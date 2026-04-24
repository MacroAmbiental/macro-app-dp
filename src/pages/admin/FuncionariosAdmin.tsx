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
  APP_SCREENS,
  AppPermission,
  DEFAULT_ROLE_PERMISSIONS,
  ROLE_LABELS,
  UserRole,
  getRoleLabel,
  normalizeUserRole,
  resolvePermissions,
} from '../../config/accessControl';
import { appConfig } from '../../config/appConfig';
import { firestoreCollections } from '../../config/firestoreCollections';
import { useFuncoes } from '../../hooks/useFuncao';
import { useSetores } from '../../hooks/useSetores';

interface Funcionario {
  id: string;
  nome: string;
  email: string;
  telefone: string;
  funcao: string;
  perfil?: string;
  permissoes?: AppPermission[];
  empresaId: string;
  empresaNome: string;
  setor?: string | null;
  equipamentoTitularId?: string | null;
  ativo: boolean;
  criarUsuario?: boolean;
  usuarioEmail?: string | null;
  authUid?: string | null;
}

interface EditandoFuncionario extends Funcionario {
  usuarioSenha?: string;
}

interface Empresa {
  id: string;
  nome: string;
}

interface FuncionarioForm {
  nome: string;
  email: string;
  telefone: string;
  empresaId: string;
  funcao: string;
  perfil: UserRole;
  permissoes: AppPermission[];
  setor: string;
  equipamentoTitularId: string;
  criarUsuario: boolean;
  usuarioEmail: string;
  usuarioSenha: string;
}

const papeisDisponiveis: UserRole[] = [
  'departamento_pessoal',
  'administrador',
  'motorista',
];

const telasAdministrativas = APP_SCREENS.filter(
  (screen) => screen.area === 'private' && screen.permission !== 'dashboard_privado'
);

const telasOperacionais = APP_SCREENS.filter(
  (screen) => screen.area === 'public' && screen.permission !== 'dashboard_publico'
);

const formInicial: FuncionarioForm = {
  nome: '',
  email: '',
  telefone: '',
  empresaId: '',
  funcao: '',
  perfil: 'motorista',
  permissoes: DEFAULT_ROLE_PERMISSIONS.motorista,
  setor: '',
  equipamentoTitularId: '',
  criarUsuario: false,
  usuarioEmail: '',
  usuarioSenha: '',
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

const FuncionariosAdmin: React.FC = () => {
  const [lista, setLista] = useState<Funcionario[]>([]);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [form, setForm] = useState<FuncionarioForm>(formInicial);
  const [editando, setEditando] = useState<EditandoFuncionario | null>(null);
  const [loading, setLoading] = useState(false);
  const [filtroUsuario, setFiltroUsuario] = useState('todos');
  const [filtroAtivo, setFiltroAtivo] = useState('todos');
  const [filtroBusca, setFiltroBusca] = useState('');
  const [paginaAtual, setPaginaAtual] = useState(1);
  const { funcoes, loading: loadingFuncoes } = useFuncoes();
  const { setores, loading: loadingSetores } = useSetores();
  const itensPorPagina = 10;

  useEffect(() => {
    void carregarFuncionarios();
    void carregarEmpresas();
  }, []);

  const carregarFuncionarios = async () => {
    setLoading(true);
    const snapshot = await getDocs(collection(db, firestoreCollections.funcionarios));
    const funcionarios = snapshot.docs
      .map((registro) => ({
        id: registro.id,
        ...(registro.data() as Omit<Funcionario, 'id'>),
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome));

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
      setor?: string | null;
      perfil?: string;
      permissoes?: AppPermission[];
      equipamentoTitularId?: string | null;
      ativo?: boolean;
      criarUsuario?: boolean;
      usuarioEmail?: string | null;
    },
    authUid: string | null
  ) => {
    const perfil = normalizeUserRole(dados.perfil || dados.funcao);

    return {
      nome: dados.nome,
      email: dados.email,
      telefone: dados.telefone,
      funcao: (dados.funcao || '').trim(),
      perfil,
      permissoes: resolvePermissions(perfil, dados.permissoes ?? null),
      empresaId: dados.empresaId,
      empresaNome: dados.empresaNome,
      setor:
        perfil === 'departamento_pessoal'
          ? normalizarNomeSetor(dados.setor)
          : '',
      equipamentoTitularId:
        perfil === 'departamento_pessoal' ? null : dados.equipamentoTitularId || null,
      ativo: dados.ativo ?? true,
      criarUsuario: !!dados.criarUsuario,
      usuarioEmail: dados.criarUsuario ? dados.usuarioEmail || null : null,
      authUid,
    };
  };

  const validarFormulario = async (
    dados: {
      id?: string;
      nome: string;
      email: string;
      empresaId: string;
      funcao?: string | null;
      criarUsuario?: boolean;
      usuarioEmail?: string | null;
      usuarioSenha?: string;
      authUid?: string | null;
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
      Swal.fire('Atencao', 'Selecione uma função.', 'warning');
      return false;
    }

    if (dados.criarUsuario) {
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

  const alternarPermissaoForm = (permission: AppPermission) => {
    setForm((estadoAtual) => {
      const proximaLista = estadoAtual.permissoes.includes(permission)
        ? estadoAtual.permissoes.filter((item) => item !== permission)
        : [...estadoAtual.permissoes, permission];

      return {
        ...estadoAtual,
        permissoes: proximaLista,
      };
    });
  };

  const alternarPermissaoEdicao = (permission: AppPermission) => {
    setEditando((estadoAtual) => {
      if (!estadoAtual) return estadoAtual;

      const permissoesAtuais = estadoAtual.permissoes ?? [];
      const proximaLista = permissoesAtuais.includes(permission)
        ? permissoesAtuais.filter((item) => item !== permission)
        : [...permissoesAtuais, permission];

      return {
        ...estadoAtual,
        permissoes: proximaLista,
      };
    });
  };

  const salvar = async () => {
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
        permissoes: DEFAULT_ROLE_PERMISSIONS.motorista,
      });
      await carregarFuncionarios();
    } catch (error: any) {
      Swal.fire('Erro', error.message || 'Erro ao salvar funcionario.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const salvarEdicao = async () => {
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
    } catch (error: any) {
      Swal.fire('Erro', error.message || 'Erro ao atualizar funcionario.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const ativarDesativar = async (funcionario: Funcionario) => {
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
    } catch (error: any) {
      Swal.fire('Erro', error.message || 'Erro ao atualizar status.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const exportarCSV = () => {
    const linhas = [
      ['Nome', 'Email', 'Telefone', 'Perfil', 'Empresa', 'Setor', 'Usuario', 'Status'],
      ...lista.map((funcionario) => [
        funcionario.nome,
        funcionario.email,
        funcionario.telefone,
        getRoleLabel(funcionario.perfil || funcionario.funcao),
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

  const totalPaginas = Math.max(1, Math.ceil(listaFiltrada.length / itensPorPagina));
  const paginaCorrigida = Math.min(paginaAtual, totalPaginas);
  const listaPaginada = listaFiltrada.slice(
    (paginaCorrigida - 1) * itensPorPagina,
    paginaCorrigida * itensPorPagina
  );

  const abrirEdicao = (funcionario: Funcionario) => {
    const perfil = normalizeUserRole(funcionario.perfil || funcionario.funcao);

    setEditando({
      ...funcionario,
      perfil,
      permissoes: resolvePermissions(perfil, funcionario.permissoes ?? null),
      usuarioSenha: '',
    });
  };

  const renderFormUsuario = (
    dados: { criarUsuario?: boolean; usuarioEmail?: string | null; usuarioSenha?: string; authUid?: string | null },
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

  const renderPermissoes = (
    prefixo: string,
    perfil: UserRole,
    permissoes: AppPermission[],
    onToggle: (permission: AppPermission) => void,
    onReset: () => void
  ) => (
    <div className="border rounded p-3 mt-4">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div>
          <strong>Telas liberadas</strong>
          <div className="text-muted small">
            Perfil base: {ROLE_LABELS[perfil]}. A tela inicial fica garantida automaticamente.
          </div>
        </div>

        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onReset}>
          Restaurar padrao do perfil
        </button>
      </div>

      <div className="row g-4">
        <div className="col-lg-6">
          <div className="border rounded p-3 h-100">
            <h3 className="h6 text-primary">Area administrativa</h3>
            {telasAdministrativas.map((screen) => (
              <div className="form-check mt-2" key={screen.permission}>
                <input
                  className="form-check-input"
                  type="checkbox"
                  id={`${prefixo}-${screen.permission}`}
                  checked={permissoes.includes(screen.permission)}
                  onChange={() => onToggle(screen.permission)}
                />
                <label className="form-check-label" htmlFor={`${prefixo}-${screen.permission}`}>
                  {screen.label}
                </label>
              </div>
            ))}
          </div>
        </div>

        <div className="col-lg-6">
          <div className="border rounded p-3 h-100">
            <h3 className="h6 text-primary">Area do motorista</h3>
            {telasOperacionais.map((screen) => (
              <div className="form-check mt-2" key={screen.permission}>
                <input
                  className="form-check-input"
                  type="checkbox"
                  id={`${prefixo}-${screen.permission}`}
                  checked={permissoes.includes(screen.permission)}
                  onChange={() => onToggle(screen.permission)}
                />
                <label className="form-check-label" htmlFor={`${prefixo}-${screen.permission}`}>
                  {screen.label}
                </label>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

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
              O Departamento Pessoal cria usuarios, define o perfil e escolhe as telas
              liberadas para cada colaborador.
            </p>
          </div>

          <button className="btn btn-outline-success btn-sm" onClick={exportarCSV}>
            Exportar CSV
          </button>
        </div>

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
              <label className="form-label">Função</label>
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
                  {loadingFuncoes ? 'Carregando funções...' : 'Selecione uma função'}
                </option>
                {funcoesDisponiveis.map((funcao) => (
                  <option key={funcao} value={funcao}>
                    {funcao}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-3">
              <label className="form-label">Perfil de acesso</label>
              <select
                className="form-select"
                value={form.perfil}
                onChange={(event) =>
                  setForm((estadoAtual) => ({
                    ...estadoAtual,
                    perfil: event.target.value as UserRole,
                    permissoes: DEFAULT_ROLE_PERMISSIONS[event.target.value as UserRole],
                  }))
                }
              >
                {papeisDisponiveis.map((papel) => (
                  <option key={papel} value={papel}>
                    {ROLE_LABELS[papel]}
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

          {renderPermissoes(
            'novo',
            form.perfil,
            form.permissoes,
            alternarPermissaoForm,
            () =>
              setForm((estadoAtual) => ({
                ...estadoAtual,
                permissoes: DEFAULT_ROLE_PERMISSIONS[estadoAtual.perfil],
              }))
          )}

          <button type="button" className="btn btn-success mt-3" onClick={salvar} disabled={loading}>
            {loading ? 'Salvando...' : 'Salvar funcionario'}
          </button>
        </div>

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
              <strong>{funcionario.nome}</strong> — {getRoleLabel(funcionario.perfil || funcionario.funcao)}
              <br />
              <small>{funcionario.email}</small>
              <br />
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

              <div className="mt-2">
                <button className="btn btn-primary btn-sm me-2" onClick={() => abrirEdicao(funcionario)}>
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
                <div className="col-md-6">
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

                <div className="col-md-6">
                  <label className="form-label">Função</label>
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
                      {loadingFuncoes ? 'Carregando funções...' : 'Selecione uma função'}
                    </option>
                    {funcoesDisponiveis.map((funcao) => (
                      <option key={funcao} value={funcao}>
                        {funcao}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="row mt-2">
                <div className="col-md-6">
                  <label className="form-label">Perfil de acesso</label>
                  <select
                    className="form-select"
                    value={normalizeUserRole(editando.perfil || editando.funcao)}
                    onChange={(event) =>
                      setEditando((estadoAtual) =>
                        estadoAtual
                          ? {
                              ...estadoAtual,
                              perfil: event.target.value,
                              permissoes: DEFAULT_ROLE_PERMISSIONS[event.target.value as UserRole],
                            }
                          : estadoAtual
                      )
                    }
                  >
                    {papeisDisponiveis.map((papel) => (
                      <option key={papel} value={papel}>
                        {ROLE_LABELS[papel]}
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

              {renderPermissoes(
                'edicao',
                normalizeUserRole(editando.perfil || editando.funcao),
                editando.permissoes ??
                  DEFAULT_ROLE_PERMISSIONS[
                    normalizeUserRole(editando.perfil || editando.funcao)
                  ],
                alternarPermissaoEdicao,
                () =>
                  setEditando((estadoAtual) =>
                    estadoAtual
                      ? {
                          ...estadoAtual,
                          permissoes:
                            DEFAULT_ROLE_PERMISSIONS[
                              normalizeUserRole(estadoAtual.perfil || estadoAtual.funcao)
                            ],
                        }
                      : estadoAtual
                  )
              )}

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
