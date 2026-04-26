import React, { useEffect, useMemo, useState } from 'react';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import Swal from 'sweetalert2';
import { authAdmin, db } from '../../firebaseConfig';
import {
  AppPermission,
  PermissionPresetRole,
} from '../../config/accessControl';
import { appConfig } from '../../config/appConfig';
import { firestoreCollections } from '../../config/firestoreCollections';
import { useAccessCatalog } from '../../contexts/AccessCatalogContext';
import { useCargo } from '../../hooks/useCargo';
import { useFuncoes } from '../../hooks/useFuncao';
import { usePermissionMode } from '../../hooks/usePermissionMode';
import { useSetores } from '../../hooks/useSetores';
import { PermissaoAcesso } from '../../types/PermissaoAcesso';
import { PermissaoUsuarioVinculada } from '../../types/PermissaoUsuarioVinculada';
import { normalizeAccessValue } from '../../utils/accessProfiles';

interface Funcionario {
  id: string;
  nome: string;
  email: string;
  telefone: string;
  funcao: string;
  cargo?: string | null;
  empresaId: string;
  empresaNome: string;
  setor?: string | null;
  equipamentoTitularId?: string | null;
  ativo: boolean;
  criarUsuario?: boolean;
  usuarioEmail?: string | null;
  authUid?: string | null;
  permissoesUsuario?: PermissaoUsuarioVinculada[];
}

interface EditandoFuncionario extends Funcionario {
  usuarioSenha?: string;
}

interface Empresa {
  id: string;
  nome: string;
}

interface FuncionarioComPermissoes extends Funcionario {
  permissoesVinculadas: PermissaoAcesso[];
  origensPermissao: string[];
  temPermissao: boolean;
}

interface FuncionarioForm {
  nome: string;
  email: string;
  telefone: string;
  empresaId: string;
  funcao: string;
  cargo: string;
  setor: string;
  criarUsuario: boolean;
  usuarioEmail: string;
  usuarioSenha: string;
  permissoesUsuario: PermissaoUsuarioVinculada[];
}

const formInicial: FuncionarioForm = {
  nome: '',
  email: '',
  telefone: '',
  empresaId: '',
  funcao: '',
  cargo: '',
  setor: '',
  criarUsuario: false,
  usuarioEmail: '',
  usuarioSenha: '',
  permissoesUsuario: [],
};

const aplicarMascaraTelefone = (valor: string) => {
  const apenasNumeros = valor.replace(/\D/g, '');

  if (apenasNumeros.length <= 10) {
    return apenasNumeros
      .replace(/(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{4})(\d)/, '$1-$2');
  }

  return apenasNumeros
    .replace(/(\d{2})(\d)/, '($1) $2')
    .replace(/(\d{5})(\d)/, '$1-$2');
};

const emailEhValido = (email: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const normalizarNomeSetor = (valor?: string | null) =>
  (valor || '').replace(/\s+/g, ' ').trim();

const compararTexto = (valorA: string, valorB: string) =>
  valorA.localeCompare(valorB, 'pt-BR', { sensitivity: 'base' });

const PERMISSOES_AUTOMATICAS: AppPermission[] = [
  'dashboard_privado',
  'dashboard_publico',
];

const obterOrigensPermissao = (
  permissao: PermissaoAcesso,
  funcionario: Funcionario
) => {
  const origens: string[] = [];

  if (
    funcionario.setor &&
    (permissao.setores ?? []).some(
      (setor) => normalizeAccessValue(setor) === normalizeAccessValue(funcionario.setor)
    )
  ) {
    origens.push('setor');
  }

  if (
    funcionario.funcao &&
    (permissao.funcoes ?? []).some(
      (funcao) => normalizeAccessValue(funcao) === normalizeAccessValue(funcionario.funcao)
    )
  ) {
    origens.push('funcao');
  }

  if (
    funcionario.cargo &&
    (permissao.cargos ?? []).some(
      (cargo) => normalizeAccessValue(cargo) === normalizeAccessValue(funcionario.cargo)
    )
  ) {
    origens.push('cargo');
  }

  if (
    (funcionario.empresaId &&
      (permissao.empresasIds ?? []).includes(funcionario.empresaId)) ||
    (funcionario.empresaNome &&
      (permissao.empresasNomes ?? []).some(
        (empresa) => normalizeAccessValue(empresa) === normalizeAccessValue(funcionario.empresaNome)
      ))
  ) {
    origens.push('empresa');
  }

  return origens;
};

const filtrarPermissoesEditaveis = (permissoes?: AppPermission[] | string[] | null) =>
  (permissoes ?? []).filter(
    (permission): permission is AppPermission =>
      !PERMISSOES_AUTOMATICAS.includes(permission as AppPermission)
  );

const construirPermissoesUsuario = (
  funcionario: {
    criarUsuario?: boolean;
    empresaId?: string;
    empresaNome?: string;
    funcao?: string | null;
    cargo?: string | null;
    setor?: string | null;
    permissoesUsuario?: PermissaoUsuarioVinculada[];
  },
  permissoesAcesso: PermissaoAcesso[]
) => {
  if (!funcionario.criarUsuario) return [];

  const overridesMap = new Map(
    (funcionario.permissoesUsuario ?? []).map((permissao) => [
      permissao.permissaoId,
      permissao,
    ])
  );

  return permissoesAcesso
    .filter((permissao) => obterOrigensPermissao(permissao, funcionario as Funcionario).length > 0)
    .map((permissao) => {
      const override = permissao.id ? overridesMap.get(permissao.id) : undefined;

      return {
        permissaoId: permissao.id || '',
        nome: permissao.nome,
        rolePadrao: override?.rolePadrao ?? permissao.rolePadrao,
        permissoes: override?.permissoes ?? filtrarPermissoesEditaveis(permissao.permissoes),
      };
    })
    .sort((a, b) => compararTexto(a.nome, b.nome));
};

const FuncionariosAdmin: React.FC = () => {
  const { canEdit, isViewOnly } = usePermissionMode('funcionarios');
  const { presetConfigs, screens } = useAccessCatalog();
  const [lista, setLista] = useState<Funcionario[]>([]);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [form, setForm] = useState<FuncionarioForm>(formInicial);
  const [editando, setEditando] = useState<EditandoFuncionario | null>(null);
  const [loading, setLoading] = useState(false);
  const [permissoesAcesso, setPermissoesAcesso] = useState<PermissaoAcesso[]>([]);
  const [filtroUsuario, setFiltroUsuario] = useState('todos');
  const [filtroAtivo, setFiltroAtivo] = useState('todos');
  const [filtroBusca, setFiltroBusca] = useState('');
  const [paginaAtual, setPaginaAtual] = useState(1);
  const { cargos, loading: loadingCargos } = useCargo();
  const { funcoes, loading: loadingFuncoes } = useFuncoes();
  const { setores, loading: loadingSetores } = useSetores();
  const itensPorPagina = 10;

  const presetLabels = useMemo(
    () =>
      Object.fromEntries(
        presetConfigs.map((preset) => [preset.role, preset.label])
      ) as Record<PermissionPresetRole, string>,
    [presetConfigs]
  );

  useEffect(() => {
    void carregarFuncionarios();
    void carregarEmpresas();
    void carregarPermissoesAcesso();
  }, []);

  useEffect(() => {
    setForm((estadoAtual) => {
      const permissoesUsuario = construirPermissoesUsuario(estadoAtual, permissoesAcesso);

      if (
        JSON.stringify(estadoAtual.permissoesUsuario ?? []) ===
        JSON.stringify(permissoesUsuario)
      ) {
        return estadoAtual;
      }

      return {
        ...estadoAtual,
        permissoesUsuario,
      };
    });
  }, [
    form.criarUsuario,
    form.empresaId,
    form.funcao,
    form.cargo,
    form.setor,
    permissoesAcesso,
  ]);

  useEffect(() => {
    if (!editando) return;

    setEditando((estadoAtual) => {
      if (!estadoAtual) return estadoAtual;

      const permissoesUsuario = construirPermissoesUsuario(estadoAtual, permissoesAcesso);

      if (
        JSON.stringify(estadoAtual.permissoesUsuario ?? []) ===
        JSON.stringify(permissoesUsuario)
      ) {
        return estadoAtual;
      }

      return {
        ...estadoAtual,
        permissoesUsuario,
      };
    });
  }, [
    editando?.criarUsuario,
    editando?.empresaId,
    editando?.funcao,
    editando?.cargo,
    editando?.setor,
    permissoesAcesso,
  ]);

  const carregarFuncionarios = async () => {
    setLoading(true);
    const snapshot = await getDocs(collection(db, firestoreCollections.funcionarios));
    const funcionarios = snapshot.docs
      .map((registro) => ({
        id: registro.id,
        ...(registro.data() as Omit<Funcionario, 'id'>),
      }))
      .sort((a, b) => compararTexto(a.nome, b.nome));

    setLista(funcionarios);
    setLoading(false);
  };

  const carregarEmpresas = async () => {
    const snapshot = await getDocs(collection(db, firestoreCollections.empresas));
    const empresasCarregadas = snapshot.docs.map((registro) => ({
      id: registro.id,
      ...(registro.data() as Omit<Empresa, 'id'>),
    }));

    setEmpresas(empresasCarregadas);

    if (empresasCarregadas.length === 1) {
      setForm((estadoAtual) => ({
        ...estadoAtual,
        empresaId: empresasCarregadas[0].id,
      }));
    }
  };

  const carregarPermissoesAcesso = async () => {
    const snapshot = await getDocs(collection(db, firestoreCollections.permissoesAcesso));
    const permissoes = snapshot.docs
      .map((registro) => ({
        id: registro.id,
        ...(registro.data() as Omit<PermissaoAcesso, 'id'>),
      }))
      .sort((a, b) => compararTexto(a.nome, b.nome));

    setPermissoesAcesso(permissoes);
  };

  const validarEmailDuplicado = async (email: string, funcionarioId?: string) => {
    const usuariosQuery = query(
      collection(db, firestoreCollections.funcionarios),
      where('usuarioEmail', '==', email)
    );
    const snapshot = await getDocs(usuariosQuery);

    if (snapshot.empty) return false;

    return snapshot.docs.some((registro) => registro.id !== funcionarioId);
  };

  const montarPayload = (
    dados: {
      nome: string;
      email: string;
      telefone: string;
      empresaId: string;
      empresaNome: string;
      funcao?: string | null;
      cargo?: string | null;
      setor?: string | null;
      ativo?: boolean;
      criarUsuario?: boolean;
      usuarioEmail?: string | null;
      permissoesUsuario?: PermissaoUsuarioVinculada[];
    },
    authUid: string | null
  ) => ({
    nome: dados.nome,
    email: dados.email,
    telefone: dados.telefone,
    funcao: (dados.funcao || '').trim(),
    cargo: (dados.cargo || '').trim(),
    empresaId: dados.empresaId,
    empresaNome: dados.empresaNome,
    setor: normalizarNomeSetor(dados.setor),
    equipamentoTitularId: null,
    ativo: dados.ativo ?? true,
    criarUsuario: !!dados.criarUsuario,
    usuarioEmail: dados.criarUsuario ? dados.usuarioEmail || null : null,
    permissoesUsuario: dados.criarUsuario ? dados.permissoesUsuario ?? [] : [],
    authUid,
  });

  const validarFormulario = async (
    dados: {
      id?: string;
      nome: string;
      email: string;
      empresaId: string;
      funcao?: string | null;
      cargo?: string | null;
      criarUsuario?: boolean;
      usuarioEmail?: string | null;
      usuarioSenha?: string;
      authUid?: string | null;
      permissoesUsuario?: PermissaoUsuarioVinculada[];
    }
  ) => {
    if (!dados.nome || !dados.email) {
      Swal.fire('Atencao', 'Nome e e-mail sao obrigatorios.', 'warning');
      return false;
    }

    if (!emailEhValido(dados.email)) {
      Swal.fire('Erro', 'Digite um e-mail valido.', 'error');
      return false;
    }

    if (!dados.empresaId) {
      Swal.fire('Atencao', 'Selecione uma empresa.', 'warning');
      return false;
    }

    if (!dados.funcao || !dados.funcao.trim()) {
      Swal.fire('Atencao', 'Selecione uma funcao.', 'warning');
      return false;
    }

    if (dados.criarUsuario) {
      if ((dados.permissoesUsuario ?? []).length === 0) {
        Swal.fire(
          'Atencao',
          'Nenhuma permissao automatica foi encontrada para este funcionario. Ajuste empresa, funcao, cargo ou setor antes de criar o login.',
          'warning'
        );
        return false;
      }

      if (!emailEhValido(dados.usuarioEmail || '')) {
        Swal.fire('Erro', 'O usuario deve ser um e-mail valido.', 'error');
        return false;
      }

      if (
        !dados.authUid &&
        (!dados.usuarioSenha ||
          dados.usuarioSenha.length < appConfig.auth.minPasswordLength)
      ) {
        Swal.fire(
          'Erro',
          `A senha deve ter pelo menos ${appConfig.auth.minPasswordLength} caracteres.`,
          'error'
        );
        return false;
      }

      const emailDuplicado = await validarEmailDuplicado(
        dados.usuarioEmail || '',
        dados.id
      );

      if (emailDuplicado && !dados.authUid) {
        Swal.fire('Erro', 'Este e-mail ja esta cadastrado como usuario.', 'error');
        return false;
      }
    }

    return true;
  };

  const salvar = async () => {
    if (!canEdit) return;
    const formularioValido = await validarFormulario(form);
    if (!formularioValido) return;

    const empresa = empresas.find((item) => item.id === form.empresaId);
    let authUid: string | null = null;

    try {
      setLoading(true);

      if (form.criarUsuario) {
        const credenciais = await createUserWithEmailAndPassword(
          authAdmin,
          form.usuarioEmail,
          form.usuarioSenha
        );
        authUid = credenciais.user.uid;
      }

      await addDoc(collection(db, firestoreCollections.funcionarios), {
        ...montarPayload(
          {
            ...form,
            empresaNome: empresa?.nome || '',
          },
          authUid
        ),
        criadoEm: new Date(),
      });

      Swal.fire('Sucesso!', 'Funcionario cadastrado.', 'success');
      setForm({
        ...formInicial,
        empresaId: empresas.length === 1 ? empresas[0].id : '',
      });
      await carregarFuncionarios();
      await carregarPermissoesAcesso();
    } catch (error: any) {
      Swal.fire('Erro', error.message || 'Erro ao salvar funcionario.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const salvarEdicao = async () => {
    if (!canEdit) return;
    if (!editando) return;

    const formularioValido = await validarFormulario(editando);
    if (!formularioValido) return;

    const empresa = empresas.find((item) => item.id === editando.empresaId);
    let authUid = editando.authUid || null;

    try {
      setLoading(true);

      if (editando.criarUsuario && !editando.authUid) {
        const credenciais = await createUserWithEmailAndPassword(
          authAdmin,
          editando.usuarioEmail || '',
          editando.usuarioSenha || ''
        );
        authUid = credenciais.user.uid;
      }

      await updateDoc(
        doc(db, firestoreCollections.funcionarios, editando.id),
        montarPayload(
          {
            ...editando,
            empresaNome: empresa?.nome || editando.empresaNome,
          },
          authUid
        )
      );

      Swal.fire('Sucesso!', 'Funcionario atualizado.', 'success');
      setEditando(null);
      await carregarFuncionarios();
      await carregarPermissoesAcesso();
    } catch (error: any) {
      Swal.fire('Erro', error.message || 'Erro ao atualizar funcionario.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const ativarDesativar = async (funcionario: Funcionario) => {
    if (!canEdit) return;
    const confirmacao = await Swal.fire({
      title: funcionario.ativo ? 'Desativar funcionario?' : 'Ativar funcionario?',
      text: funcionario.ativo
        ? 'Ele nao podera mais acessar o sistema.'
        : 'Ele voltara a ter acesso ao sistema.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: funcionario.ativo ? 'Desativar' : 'Ativar',
      cancelButtonText: 'Cancelar',
    });

    if (!confirmacao.isConfirmed) return;

    try {
      setLoading(true);
      await updateDoc(doc(db, firestoreCollections.funcionarios, funcionario.id), {
        ativo: !funcionario.ativo,
      });

      Swal.fire(
        'Sucesso!',
        `Funcionario ${funcionario.ativo ? 'desativado' : 'ativado'}.`,
        'success'
      );
      await carregarFuncionarios();
      await carregarPermissoesAcesso();
    } catch (error: any) {
      Swal.fire('Erro', error.message || 'Erro ao atualizar status.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const exportarCSV = () => {
    const linhas = [
      ['Nome', 'Email', 'Telefone', 'Funcao', 'Cargo', 'Empresa', 'Setor', 'Usuario', 'Status'],
      ...lista.map((funcionario) => [
        funcionario.nome,
        funcionario.email,
        funcionario.telefone,
        funcionario.funcao || '',
        funcionario.cargo || '',
        funcionario.empresaNome,
        funcionario.setor || '',
        funcionario.usuarioEmail || '',
        funcionario.ativo ? 'Ativo' : 'Inativo',
      ]),
    ];

    const csv = linhas
      .map((linha) =>
        linha.map((coluna) => `"${(coluna || '').toString().replace(/"/g, '""')}"`).join(';')
      )
      .join('\n');

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'funcionarios.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const setoresDisponiveis = useMemo(() => {
    const setoresMap = new Map<string, string>();

    [...setores.map((setor) => setor.nome), ...lista.map((funcionario) => funcionario.setor || '')]
      .forEach((nome) => {
        const nomeNormalizado = normalizarNomeSetor(nome);

        if (!nomeNormalizado) return;

        const chave = nomeNormalizado.toLocaleLowerCase('pt-BR');

        if (!setoresMap.has(chave)) {
          setoresMap.set(chave, nomeNormalizado);
        }
      });

    return Array.from(setoresMap.values()).sort(compararTexto);
  }, [lista, setores]);

  const funcoesDisponiveis = useMemo(
    () =>
      [...funcoes]
        .map((funcao) => funcao.nome.trim())
        .filter(Boolean)
        .sort(compararTexto),
    [funcoes]
  );

  const cargosDisponiveis = useMemo(
    () =>
      [...cargos]
        .map((cargo) => cargo.nome.trim())
        .filter(Boolean)
        .sort(compararTexto),
    [cargos]
  );

  const listaFiltrada = useMemo(() => {
    return lista.filter((funcionario) => {
      if (filtroUsuario === 'com' && !funcionario.criarUsuario) return false;
      if (filtroUsuario === 'sem' && funcionario.criarUsuario) return false;
      if (filtroAtivo === 'ativos' && !funcionario.ativo) return false;
      if (filtroAtivo === 'inativos' && funcionario.ativo) return false;
      if (
        filtroBusca &&
        !funcionario.nome.toLowerCase().includes(filtroBusca.toLowerCase())
      ) {
        return false;
      }

      return true;
    });
  }, [filtroAtivo, filtroBusca, filtroUsuario, lista]);

  const funcionariosComPermissoes = useMemo<FuncionarioComPermissoes[]>(
    () =>
      lista.map((funcionario) => {
        const overridesMap = new Map(
          (funcionario.permissoesUsuario ?? []).map((permissao) => [
            permissao.permissaoId,
            permissao,
          ])
        );
        const permissoesComOrigem = permissoesAcesso
          .map((permissao) => ({
            permissao,
            origens: obterOrigensPermissao(permissao, funcionario),
          }))
          .filter((item) => item.origens.length > 0);

        const permissoesVinculadas = permissoesComOrigem
          .map((item) => {
            const override = item.permissao.id
              ? overridesMap.get(item.permissao.id)
              : undefined;

            if (!override) return item.permissao;

            return {
              ...item.permissao,
              rolePadrao: override.rolePadrao,
              permissoes: override.permissoes,
            };
          })
          .filter((permissao) => filtrarPermissoesEditaveis(permissao.permissoes).length > 0);
        const origensPermissao = Array.from(
          new Set(
            permissoesComOrigem.flatMap((item) => item.origens)
          )
        ).sort(compararTexto);

        return {
          ...funcionario,
          permissoesVinculadas,
          origensPermissao,
          temPermissao: permissoesVinculadas.length > 0,
        };
      }),
    [lista, permissoesAcesso]
  );

  const totalPaginas = Math.max(1, Math.ceil(listaFiltrada.length / itensPorPagina));
  const paginaCorrigida = Math.min(paginaAtual, totalPaginas);
  const listaPaginada = funcionariosComPermissoes.filter((funcionario) =>
    listaFiltrada.some((item) => item.id === funcionario.id)
  ).slice(
    (paginaCorrigida - 1) * itensPorPagina,
    paginaCorrigida * itensPorPagina
  );

  const abrirEdicao = (funcionario: Funcionario) => {
    if (!canEdit) return;
    setEditando({
      ...funcionario,
      usuarioSenha: '',
    });
  };

  const atualizarPermissaoUsuarioForm = (
    permissaoId: string,
    atualizar: (permissao: PermissaoUsuarioVinculada) => PermissaoUsuarioVinculada
  ) => {
    setForm((estadoAtual) => ({
      ...estadoAtual,
      permissoesUsuario: (estadoAtual.permissoesUsuario ?? []).map((permissao) =>
        permissao.permissaoId === permissaoId ? atualizar(permissao) : permissao
      ),
    }));
  };

  const atualizarPermissaoUsuarioEdicao = (
    permissaoId: string,
    atualizar: (permissao: PermissaoUsuarioVinculada) => PermissaoUsuarioVinculada
  ) => {
    setEditando((estadoAtual) =>
      estadoAtual
        ? {
            ...estadoAtual,
            permissoesUsuario: (estadoAtual.permissoesUsuario ?? []).map((permissao) =>
              permissao.permissaoId === permissaoId ? atualizar(permissao) : permissao
            ),
          }
        : estadoAtual
    );
  };

  const renderPermissoesAutomaticas = (
    funcionario: {
      empresaId?: string;
      empresaNome?: string;
      funcao?: string | null;
      cargo?: string | null;
      setor?: string | null;
      criarUsuario?: boolean;
      permissoesUsuario?: PermissaoUsuarioVinculada[];
    },
    atualizarPermissao: (
      permissaoId: string,
      atualizar: (permissao: PermissaoUsuarioVinculada) => PermissaoUsuarioVinculada
    ) => void
  ) => {
    if (!funcionario.criarUsuario) return null;

    const permissoesPreview = funcionario.permissoesUsuario ?? [];

    return (
      <div className="border rounded p-3 mt-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div>
            <strong>Permissoes automaticas do login</strong>
            <div className="text-muted small">
              O sistema encontrou as permissoes vinculadas por empresa, funcao, cargo e setor.
              Voce pode ajustar as regras e as telas deste funcionario sem alterar a permissao global.
            </div>
          </div>
          <span className="badge bg-light text-dark">
            {permissoesPreview.length} permissao(oes)
          </span>
        </div>

        {permissoesPreview.length === 0 ? (
          <div className="alert alert-warning mb-0">
            Nenhuma permissao automatica foi encontrada para este funcionario.
          </div>
        ) : (
          <div className="row g-3">
            {permissoesPreview.map((permissaoUsuario) => {
              const permissaoBase = permissoesAcesso.find(
                (permissao) => permissao.id === permissaoUsuario.permissaoId
              );
              const origens = permissaoBase
                ? obterOrigensPermissao(permissaoBase, funcionario as Funcionario)
                : [];

              return (
                <div className="col-12" key={permissaoUsuario.permissaoId}>
                  <div className="border rounded p-3 h-100 bg-white">
                    <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                      <div>
                        <h3 className="h6 mb-1">{permissaoUsuario.nome}</h3>
                        <div className="d-flex gap-2 flex-wrap">
                          {origens.map((origem) => (
                            <span className="badge bg-light text-dark" key={origem}>
                              Vinculo por {origem}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div style={{ minWidth: 220 }}>
                        <label className="form-label mb-1">Role da permissao</label>
                        <select
                          className="form-select form-select-sm"
                          value={permissaoUsuario.rolePadrao}
                          onChange={(event) =>
                            atualizarPermissao(
                              permissaoUsuario.permissaoId,
                              (permissaoAtual) => ({
                                ...permissaoAtual,
                                rolePadrao: event.target.value as PermissionPresetRole,
                              })
                            )
                          }
                        >
                          {presetConfigs.map((preset) => (
                            <option key={preset.role} value={preset.role}>
                              {preset.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="mb-2">
                      <strong>Role atual:</strong> {presetLabels[permissaoUsuario.rolePadrao]}
                    </div>

                    <div className="row g-2">
                      {screens
                        .filter(
                          (screen) => !PERMISSOES_AUTOMATICAS.includes(screen.permission)
                        )
                        .sort((a, b) => compararTexto(a.label, b.label))
                        .map((screen) => (
                          <div className="col-md-6" key={screen.permission}>
                            <div className="form-check">
                              <input
                                className="form-check-input"
                                type="checkbox"
                                id={`${permissaoUsuario.permissaoId}-${screen.permission}`}
                                checked={permissaoUsuario.permissoes.includes(screen.permission)}
                                onChange={() =>
                                  atualizarPermissao(
                                    permissaoUsuario.permissaoId,
                                    (permissaoAtual) => {
                                      const jaExiste = permissaoAtual.permissoes.includes(
                                        screen.permission
                                      );

                                      return {
                                        ...permissaoAtual,
                                        permissoes: jaExiste
                                          ? permissaoAtual.permissoes.filter(
                                              (item) => item !== screen.permission
                                            )
                                          : [...permissaoAtual.permissoes, screen.permission],
                                      };
                                    }
                                  )
                                }
                              />
                              <label
                                className="form-check-label"
                                htmlFor={`${permissaoUsuario.permissaoId}-${screen.permission}`}
                              >
                                {screen.label}
                              </label>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderFormUsuario = (
    dados: {
      criarUsuario?: boolean;
      usuarioEmail?: string | null;
      usuarioSenha?: string;
      authUid?: string | null;
    },
    atualizar: (campo: 'usuarioEmail' | 'usuarioSenha', valor: string) => void
  ) => {
    if (!dados.criarUsuario) return null;

    return (
      <div className="row mt-3">
        <div className="col-md-6">
          <label className="form-label">Usuario (e-mail)</label>
          <input
            className="form-control"
            value={dados.usuarioEmail || ''}
            onChange={(event) => atualizar('usuarioEmail', event.target.value)}
          />
        </div>

        {!dados.authUid ? (
          <div className="col-md-6">
            <label className="form-label">Senha</label>
            <input
              type="password"
              className="form-control"
              value={dados.usuarioSenha || ''}
              onChange={(event) => atualizar('usuarioSenha', event.target.value)}
            />
          </div>
        ) : null}
      </div>
    );
  };

  if (loading && lista.length === 0) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ height: '80vh' }}>
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Carregando...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-vh-100">
      <div className="container mt-4 pb-5">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div>
            <h1 className="text-primary mb-0">Funcionarios</h1>
            <p className="text-muted mb-0">
              Cadastre os colaboradores e os usuarios. O acesso ao sistema e definido
              somente na aba de permissoes.
            </p>
            {isViewOnly ? (
              <div className="alert alert-info mt-3 mb-0">
                Acesso em modo visualizador. Voce pode ver a listagem, mas nao pode criar ou alterar registros.
              </div>
            ) : null}
          </div>

          <button className="btn btn-outline-success btn-sm" onClick={exportarCSV}>
            Exportar CSV
          </button>
        </div>

        {canEdit ? (
        <div className="card p-4 mb-4">
          <h2 className="text-primary mb-3">Novo cadastro</h2>

          <div className="row mt-2">
            <div className="col-md-4">
              <label className="form-label">Nome</label>
              <input
                className="form-control"
                value={form.nome}
                onChange={(event) =>
                  setForm((estadoAtual) => ({ ...estadoAtual, nome: event.target.value }))
                }
              />
            </div>

            <div className="col-md-4">
              <label className="form-label">E-mail</label>
              <input
                className="form-control"
                value={form.email}
                onChange={(event) =>
                  setForm((estadoAtual) => ({
                    ...estadoAtual,
                    email: event.target.value,
                    usuarioEmail: estadoAtual.criarUsuario
                      ? event.target.value
                      : estadoAtual.usuarioEmail,
                  }))
                }
              />
            </div>

            <div className="col-md-4">
              <label className="form-label">Telefone</label>
              <input
                className="form-control"
                value={form.telefone}
                onChange={(event) =>
                  setForm((estadoAtual) => ({
                    ...estadoAtual,
                    telefone: aplicarMascaraTelefone(event.target.value),
                  }))
                }
              />
            </div>
          </div>

          <div className="row mt-3">
            <div className="col-md-3">
              <label className="form-label">Empresa</label>
              <select
                className="form-select"
                value={form.empresaId}
                onChange={(event) =>
                  setForm((estadoAtual) => ({ ...estadoAtual, empresaId: event.target.value }))
                }
              >
                <option value="">Selecione...</option>
                {empresas.map((empresa) => (
                  <option key={empresa.id} value={empresa.id}>
                    {empresa.nome}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-3">
              <label className="form-label">Funcao</label>
              <select
                className="form-select"
                value={form.funcao}
                onChange={(event) =>
                  setForm((estadoAtual) => ({
                    ...estadoAtual,
                    funcao: event.target.value,
                  }))
                }
                disabled={loadingFuncoes}
              >
                <option value="">
                  {loadingFuncoes ? 'Carregando funcoes...' : 'Selecione uma funcao'}
                </option>
                {funcoesDisponiveis.map((funcao) => (
                  <option key={funcao} value={funcao}>
                    {funcao}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-3">
              <label className="form-label">Cargo</label>
              <select
                className="form-select"
                value={form.cargo}
                onChange={(event) =>
                  setForm((estadoAtual) => ({
                    ...estadoAtual,
                    cargo: event.target.value,
                  }))
                }
                disabled={loadingCargos}
              >
                <option value="">
                  {loadingCargos ? 'Carregando cargos...' : 'Selecione um cargo'}
                </option>
                {cargosDisponiveis.map((cargo) => (
                  <option key={cargo} value={cargo}>
                    {cargo}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-3">
              <label className="form-label">Setor</label>
              <select
                className="form-select"
                value={form.setor}
                onChange={(event) =>
                  setForm((estadoAtual) => ({
                    ...estadoAtual,
                    setor: event.target.value,
                  }))
                }
                disabled={loadingSetores}
              >
                <option value="">
                  {loadingSetores ? 'Carregando setores...' : 'Selecione um setor'}
                </option>
                {setoresDisponiveis.map((setor) => (
                  <option key={setor} value={setor}>
                    {setor}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="alert alert-info mt-3 mb-0">
            Depois de criar o funcionario, vincule o acesso dele na aba de permissoes.
            Sem uma permissao cadastrada, o login ficara bloqueado.
          </div>

          <div className="form-check mt-4">
            <input
              className="form-check-input"
              type="checkbox"
              checked={form.criarUsuario}
              onChange={(event) =>
                setForm((estadoAtual) => ({
                  ...estadoAtual,
                  criarUsuario: event.target.checked,
                  usuarioEmail: event.target.checked ? estadoAtual.email : '',
                  usuarioSenha: event.target.checked ? estadoAtual.usuarioSenha : '',
                }))
              }
            />
            <label className="form-check-label">Criar usuario para este funcionario</label>
          </div>

          {renderFormUsuario(form, (campo, valor) =>
            setForm((estadoAtual) => ({ ...estadoAtual, [campo]: valor }))
          )}

          {renderPermissoesAutomaticas(form, atualizarPermissaoUsuarioForm)}

          <button
            type="button"
            className="btn btn-success mt-3"
            onClick={salvar}
            disabled={loading}
          >
            {loading ? 'Salvando...' : 'Salvar funcionario'}
          </button>
        </div>
        ) : null}

        <div className="card p-4 mb-4">
          <h2 className="text-primary mb-3">Listagem</h2>

          <div className="row mb-3">
            <div className="col-md-3">
              <label className="form-label">Filtro por usuario</label>
              <select
                className="form-select"
                value={filtroUsuario}
                onChange={(event) => setFiltroUsuario(event.target.value)}
              >
                <option value="todos">Todos</option>
                <option value="com">Com usuario</option>
                <option value="sem">Sem usuario</option>
              </select>
            </div>

            <div className="col-md-3">
              <label className="form-label">Filtro por status</label>
              <select
                className="form-select"
                value={filtroAtivo}
                onChange={(event) => setFiltroAtivo(event.target.value)}
              >
                <option value="todos">Todos</option>
                <option value="ativos">Ativos</option>
                <option value="inativos">Inativos</option>
              </select>
            </div>

            <div className="col-md-3">
              <label className="form-label">Buscar por nome</label>
              <input
                className="form-control"
                placeholder="Digite o nome..."
                value={filtroBusca}
                onChange={(event) => {
                  setFiltroBusca(event.target.value);
                  setPaginaAtual(1);
                }}
              />
            </div>
          </div>

          {listaPaginada.map((funcionario) => (
            <div key={funcionario.id} className="card p-3 mb-2">
              <strong>{funcionario.nome}</strong> — {funcionario.funcao || 'Sem funcao'}
              <br />
              <small>{funcionario.email}</small>
              <br />
              {funcionario.cargo ? (
                <>
                  <small>Cargo: {funcionario.cargo}</small>
                  <br />
                </>
              ) : null}
              <small>Empresa: {funcionario.empresaNome}</small>
              <br />
              {funcionario.setor ? (
                <>
                  <small>Setor: {funcionario.setor}</small>
                  <br />
                </>
              ) : null}
              {funcionario.criarUsuario ? (
                <small style={{ color: 'green' }}>Usuario criado: {funcionario.usuarioEmail}</small>
              ) : (
                <small style={{ color: 'red' }}>Sem usuario</small>
              )}
              <br />
              <small>Status: {funcionario.ativo ? 'Ativo' : 'Inativo'}</small>
              <br />
              <small
                style={{ color: funcionario.temPermissao ? 'green' : '#6c757d', fontWeight: 600 }}
              >
                {funcionario.temPermissao
                  ? 'Com permissao vinculada'
                  : 'Sem permissao vinculada'}
              </small>
              <br />
              <small>
                Permissoes:{' '}
                {funcionario.permissoesVinculadas.length > 0
                  ? funcionario.permissoesVinculadas.map((permissao) => permissao.nome).join(', ')
                  : 'Nenhuma'}
              </small>
              <br />
              <small>
                Origem do vinculo:{' '}
                {funcionario.origensPermissao.length > 0
                  ? funcionario.origensPermissao.join(', ')
                  : 'Nao vinculado por cargo, funcao, setor ou empresa'}
              </small>

              {canEdit ? (
              <div className="mt-2">
                <button
                  className="btn btn-primary btn-sm me-2"
                  onClick={() => abrirEdicao(funcionario)}
                >
                  Editar
                </button>

                <button
                  className="btn btn-warning btn-sm"
                  onClick={() => void ativarDesativar(funcionario)}
                  disabled={loading}
                >
                  {funcionario.ativo ? 'Desativar' : 'Ativar'}
                </button>
              </div>
              ) : null}
            </div>
          ))}

          <div className="d-flex justify-content-between align-items-center mt-3">
            <span>
              Pagina {paginaCorrigida} de {totalPaginas}
            </span>

            <div className="btn-group">
              <button
                className="btn btn-outline-secondary btn-sm"
                disabled={paginaCorrigida <= 1}
                onClick={() => setPaginaAtual((valorAtual) => Math.max(1, valorAtual - 1))}
              >
                Anterior
              </button>

              <button
                className="btn btn-outline-secondary btn-sm"
                disabled={paginaCorrigida >= totalPaginas}
                onClick={() =>
                  setPaginaAtual((valorAtual) => Math.min(totalPaginas, valorAtual + 1))
                }
              >
                Proxima
              </button>
            </div>
          </div>
        </div>

        {editando ? (
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              width: '100vw',
              height: '100vh',
              backgroundColor: 'rgba(0,0,0,0.5)',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              zIndex: 9999,
              padding: '20px',
            }}
          >
            <div
              style={{
                backgroundColor: '#fff',
                borderRadius: '10px',
                padding: '25px',
                width: '100%',
                maxWidth: '760px',
                boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
                maxHeight: '90vh',
                overflowY: 'auto',
              }}
            >
              <h4 className="mb-3">Editar funcionario</h4>

              <label className="form-label">Nome</label>
              <input
                className="form-control"
                value={editando.nome}
                onChange={(event) =>
                  setEditando((estadoAtual) =>
                    estadoAtual ? { ...estadoAtual, nome: event.target.value } : estadoAtual
                  )
                }
              />

              <label className="form-label mt-2">E-mail</label>
              <input
                className="form-control"
                value={editando.email}
                onChange={(event) =>
                  setEditando((estadoAtual) =>
                    estadoAtual
                      ? {
                          ...estadoAtual,
                          email: event.target.value,
                          usuarioEmail: estadoAtual.criarUsuario
                            ? event.target.value
                            : estadoAtual.usuarioEmail,
                        }
                      : estadoAtual
                  )
                }
              />

              <label className="form-label mt-2">Telefone</label>
              <input
                className="form-control"
                value={editando.telefone}
                onChange={(event) =>
                  setEditando((estadoAtual) =>
                    estadoAtual
                      ? {
                          ...estadoAtual,
                          telefone: aplicarMascaraTelefone(event.target.value),
                        }
                      : estadoAtual
                  )
                }
              />

              <div className="row mt-2">
                <div className="col-md-4">
                  <label className="form-label">Empresa</label>
                  <select
                    className="form-select"
                    value={editando.empresaId}
                    onChange={(event) =>
                      setEditando((estadoAtual) =>
                        estadoAtual
                          ? {
                              ...estadoAtual,
                              empresaId: event.target.value,
                              empresaNome:
                                empresas.find((empresa) => empresa.id === event.target.value)?.nome ||
                                estadoAtual.empresaNome,
                            }
                          : estadoAtual
                      )
                    }
                  >
                    <option value="">Selecione...</option>
                    {empresas.map((empresa) => (
                      <option key={empresa.id} value={empresa.id}>
                        {empresa.nome}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-4">
                  <label className="form-label">Funcao</label>
                  <select
                    className="form-select"
                    value={editando.funcao || ''}
                    onChange={(event) =>
                      setEditando((estadoAtual) =>
                        estadoAtual
                          ? {
                              ...estadoAtual,
                              funcao: event.target.value,
                            }
                          : estadoAtual
                      )
                    }
                    disabled={loadingFuncoes}
                  >
                    <option value="">
                      {loadingFuncoes ? 'Carregando funcoes...' : 'Selecione uma funcao'}
                    </option>
                    {funcoesDisponiveis.map((funcao) => (
                      <option key={funcao} value={funcao}>
                        {funcao}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-4">
                  <label className="form-label">Cargo</label>
                  <select
                    className="form-select"
                    value={editando.cargo || ''}
                    onChange={(event) =>
                      setEditando((estadoAtual) =>
                        estadoAtual
                          ? {
                              ...estadoAtual,
                              cargo: event.target.value,
                            }
                          : estadoAtual
                      )
                    }
                    disabled={loadingCargos}
                  >
                    <option value="">
                      {loadingCargos ? 'Carregando cargos...' : 'Selecione um cargo'}
                    </option>
                    {cargosDisponiveis.map((cargo) => (
                      <option key={cargo} value={cargo}>
                        {cargo}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="form-label mt-2">Setor</label>
              <select
                className="form-select"
                value={editando.setor || ''}
                onChange={(event) =>
                  setEditando((estadoAtual) =>
                    estadoAtual
                      ? {
                          ...estadoAtual,
                          setor: event.target.value,
                        }
                      : estadoAtual
                  )
                }
                disabled={loadingSetores}
              >
                <option value="">
                  {loadingSetores ? 'Carregando setores...' : 'Selecione um setor'}
                </option>
                {setoresDisponiveis.map((setor) => (
                  <option key={setor} value={setor}>
                    {setor}
                  </option>
                ))}
              </select>

              <div className="alert alert-info mt-3 mb-0">
                As permissoes de acesso deste colaborador sao definidas somente na aba
                de permissoes.
              </div>

              <div className="form-check mt-3">
                <input
                  className="form-check-input"
                  type="checkbox"
                  checked={!!editando.criarUsuario}
                  onChange={(event) =>
                    setEditando((estadoAtual) =>
                      estadoAtual
                        ? {
                            ...estadoAtual,
                            criarUsuario: event.target.checked,
                            usuarioEmail: event.target.checked ? estadoAtual.email : '',
                          }
                        : estadoAtual
                    )
                  }
                />
                <label className="form-check-label">Criar usuario para este funcionario</label>
              </div>

              {renderFormUsuario(editando, (campo, valor) =>
                setEditando((estadoAtual) =>
                  estadoAtual ? { ...estadoAtual, [campo]: valor } : estadoAtual
                )
              )}

              {renderPermissoesAutomaticas(editando, atualizarPermissaoUsuarioEdicao)}

              <div className="d-flex justify-content-between mt-4">
                <button className="btn btn-success" onClick={salvarEdicao} disabled={loading}>
                  {loading ? 'Salvando...' : 'Salvar'}
                </button>

                <button className="btn btn-secondary" onClick={() => setEditando(null)}>
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default FuncionariosAdmin;
