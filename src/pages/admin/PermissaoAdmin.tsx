import React, { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  updateDoc,
} from 'firebase/firestore';
import Swal from 'sweetalert2';
import { firestoreCollections } from '../../config/firestoreCollections';
import { db } from '../../firebaseConfig';
import {
  AppPermission,
  PermissionPresetRole,
  resolvePermissionPresetPermissions,
} from '../../config/accessControl';
import { useAccessCatalog } from '../../contexts/AccessCatalogContext';
import { useFuncoes } from '../../hooks/useFuncao';
import { useSetores } from '../../hooks/useSetores';
import { PermissaoAcesso } from '../../types/PermissaoAcesso';
import {
  normalizeAccessValue,
  profileMatchesEmployee,
  resolveProfilePermissions,
} from '../../utils/accessProfiles';

interface FuncionarioAcesso {
  id: string;
  nome: string;
  email: string;
  empresaId?: string;
  empresaNome?: string;
  funcao?: string;
  setor?: string | null;
  usuarioEmail?: string | null;
  ativo?: boolean;
}

interface EmpresaAcesso {
  id: string;
  nome: string;
}

interface PermissaoAcessoForm {
  id?: string | null;
  nome: string;
  rolePadrao: PermissionPresetRole;
  permissoes: AppPermission[];
  setores: string[];
  funcoes: string[];
  empresasIds: string[];
  funcionariosIds: string[];
}

type FiltroStatusPermissao = 'todos' | 'com' | 'sem';

const papeisDisponiveis: PermissionPresetRole[] = [
  'admin',
  'manager',
  'editor',
  'operator',
  'viewer',
];

const PERMISSOES_AUTOMATICAS: AppPermission[] = [
  'dashboard_privado',
  'dashboard_publico',
];

const formInicial: PermissaoAcessoForm = {
  nome: '',
  rolePadrao: 'operator',
  permissoes: [],
  setores: [],
  funcoes: [],
  empresasIds: [],
  funcionariosIds: [],
};

const compararTexto = (valorA: string, valorB: string) =>
  valorA.localeCompare(valorB, 'pt-BR', { sensitivity: 'base' });

const normalizarListaTexto = (valores: string[]) =>
  Array.from(
    new Map(
      valores
        .map((valor) => (valor || '').replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .map((valor) => [normalizeAccessValue(valor), valor] as const)
    ).values()
  ).sort(compararTexto);

const PermissaoAdmin: React.FC = () => {
  const { presetConfigs, screens } = useAccessCatalog();
  const [funcionarios, setFuncionarios] = useState<FuncionarioAcesso[]>([]);
  const [empresas, setEmpresas] = useState<EmpresaAcesso[]>([]);
  const [permissoesAcesso, setPermissoesAcesso] = useState<PermissaoAcesso[]>([]);
  const [form, setForm] = useState<PermissaoAcessoForm>(formInicial);
  const [salvando, setSalvando] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [filtroSetor, setFiltroSetor] = useState('todos');
  const [filtroFuncao, setFiltroFuncao] = useState('todos');
  const [filtroTela, setFiltroTela] = useState('todos');
  const [filtroFuncionario, setFiltroFuncionario] = useState('todos');
  const [filtroRole, setFiltroRole] = useState<'todos' | PermissionPresetRole>('todos');
  const [filtroStatusPermissao, setFiltroStatusPermissao] =
    useState<FiltroStatusPermissao>('todos');
  const { setores, loading: loadingSetores } = useSetores();
  const { funcoes, loading: loadingFuncoes } = useFuncoes();
  const presetLabels = useMemo(
    () =>
      Object.fromEntries(
        presetConfigs.map((preset) => [preset.role, preset.label])
      ) as Record<PermissionPresetRole, string>,
    [presetConfigs]
  );
  const presetDescriptions = useMemo(
    () =>
      Object.fromEntries(
        presetConfigs.map((preset) => [preset.role, preset.description])
      ) as Record<PermissionPresetRole, string>,
    [presetConfigs]
  );
  const presetPermissions = useMemo(
    () =>
      Object.fromEntries(
        presetConfigs.map((preset) => [preset.role, preset.permissions])
      ) as Record<PermissionPresetRole, AppPermission[]>,
    [presetConfigs]
  );
  const normalizarPermissoesEditaveis = (permissoes?: string[] | null) =>
    (permissoes ?? []).filter(
      (permission): permission is AppPermission =>
        screens.some((screen) => screen.permission === permission) &&
        !PERMISSOES_AUTOMATICAS.includes(permission as AppPermission)
    );
  const telasAdministrativas = screens.filter(
    (screen) =>
      screen.area === 'private' && !PERMISSOES_AUTOMATICAS.includes(screen.permission)
  );
  const telasOperacionais = screens.filter(
    (screen) =>
      screen.area === 'public' && !PERMISSOES_AUTOMATICAS.includes(screen.permission)
  );

  const carregarDados = async () => {
    setCarregando(true);

    try {
      const [funcionariosSnapshot, permissoesSnapshot, empresasSnapshot] = await Promise.all([
        getDocs(collection(db, firestoreCollections.funcionarios)),
        getDocs(collection(db, firestoreCollections.permissoesAcesso)),
        getDocs(collection(db, firestoreCollections.empresas)),
      ]);

      const funcionariosCarregados = funcionariosSnapshot.docs
        .map((registro) => ({
          id: registro.id,
          ...(registro.data() as Omit<FuncionarioAcesso, 'id'>),
        }))
        .sort((a, b) => compararTexto(a.nome, b.nome));

      const permissoesCarregadas = permissoesSnapshot.docs
        .map((registro) => ({
          id: registro.id,
          ...(registro.data() as Omit<PermissaoAcesso, 'id'>),
        }))
        .sort((a, b) => compararTexto(a.nome, b.nome));

      const empresasCarregadas = empresasSnapshot.docs
        .map((registro) => ({
          id: registro.id,
          ...(registro.data() as Omit<EmpresaAcesso, 'id'>),
        }))
        .sort((a, b) => compararTexto(a.nome, b.nome));

      setFuncionarios(funcionariosCarregados);
      setPermissoesAcesso(permissoesCarregadas);
      setEmpresas(empresasCarregadas);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    void carregarDados();
  }, []);

  useEffect(() => {
    setForm((estadoAtual) => {
      if (estadoAtual.permissoes.length > 0) return estadoAtual;

      return {
        ...estadoAtual,
        permissoes: (presetPermissions[estadoAtual.rolePadrao] ?? []).filter(
          (permission) => !PERMISSOES_AUTOMATICAS.includes(permission)
        ),
      };
    });
  }, [presetPermissions]);

  const mapaFuncionarios = useMemo(
    () => new Map(funcionarios.map((funcionario) => [funcionario.id, funcionario])),
    [funcionarios]
  );

  const mapaEmpresas = useMemo(
    () => new Map(empresas.map((empresa) => [empresa.id, empresa])),
    [empresas]
  );

  const funcionariosOrdenados = useMemo(
    () =>
      [...funcionarios].sort((a, b) => {
        if (!!a.ativo !== !!b.ativo) {
          return a.ativo === false ? 1 : -1;
        }

        return compararTexto(a.nome, b.nome);
      }),
    [funcionarios]
  );

  const setoresDisponiveis = useMemo(
    () =>
      normalizarListaTexto([
        ...setores.map((setor) => setor.nome),
        ...funcionarios.map((funcionario) => funcionario.setor || ''),
      ]),
    [funcionarios, setores]
  );

  const funcoesDisponiveis = useMemo(
    () =>
      normalizarListaTexto([
        ...funcoes.map((funcao) => funcao.nome),
        ...funcionarios.map((funcionario) => funcionario.funcao || ''),
      ]),
    [funcoes, funcionarios]
  );

  const empresasDisponiveis = useMemo(() => {
    const empresasMap = new Map<string, EmpresaAcesso>();

    empresas.forEach((empresa) => {
      empresasMap.set(empresa.id, empresa);
    });

    funcionarios.forEach((funcionario) => {
      if (
        funcionario.empresaId &&
        funcionario.empresaNome &&
        !empresasMap.has(funcionario.empresaId)
      ) {
        empresasMap.set(funcionario.empresaId, {
          id: funcionario.empresaId,
          nome: funcionario.empresaNome,
        });
      }
    });

    return Array.from(empresasMap.values()).sort((a, b) => compararTexto(a.nome, b.nome));
  }, [empresas, funcionarios]);

  const montarFormularioInicial = (
    rolePadrao: PermissionPresetRole = 'operator'
  ): PermissaoAcessoForm => ({
    ...formInicial,
    rolePadrao,
    permissoes: (presetPermissions[rolePadrao] ?? []).filter(
      (permission) => !PERMISSOES_AUTOMATICAS.includes(permission)
    ),
  });

  const telasDisponiveis = useMemo(
    () =>
      screens
        .filter((screen) => !PERMISSOES_AUTOMATICAS.includes(screen.permission))
        .sort((a, b) => compararTexto(a.label, b.label)),
    [screens]
  );

  const permissoesDetalhadas = useMemo(
    () =>
      permissoesAcesso.map((permissao) => {
        const telasLiberadas = normalizarPermissoesEditaveis(permissao.permissoes)
          .map(
            (permission) =>
              screens.find((screen) => screen.permission === permission)?.label || permission
          )
          .sort(compararTexto);
        const empresasNomes = (
          permissao.empresasNomes ??
          (permissao.empresasIds ?? [])
            .map((empresaId) => mapaEmpresas.get(empresaId)?.nome || empresaId)
            .filter(Boolean)
        ).sort(compararTexto);

        return {
          ...permissao,
          empresasNomes,
          telasLiberadas,
        };
      }),
    [mapaEmpresas, permissoesAcesso, screens]
  );

  const funcionariosComPermissoes = useMemo(
    () =>
      funcionarios.map((funcionario) => {
        const permissoesVinculadas = permissoesAcesso.filter((permissao) =>
          profileMatchesEmployee(permissao, {
            funcionarioId: funcionario.id,
            setor: funcionario.setor,
            funcao: funcionario.funcao,
            empresaId: funcionario.empresaId,
            empresaNome: funcionario.empresaNome,
          })
        );

        const telasLiberadas = Array.from(
          new Set(
            permissoesVinculadas.flatMap((permissao) =>
              resolveProfilePermissions(permissao, screens, presetConfigs)
                .filter((permission) => !PERMISSOES_AUTOMATICAS.includes(permission))
                .map(
                  (permission) =>
                    screens.find((screen) => screen.permission === permission)?.label ||
                    permission
                )
            )
          )
        ).sort(compararTexto);

        return {
          ...funcionario,
          permissoesVinculadas,
          telasLiberadas,
          temPermissao: permissoesVinculadas.length > 0,
        };
      }),
    [funcionarios, permissoesAcesso, presetConfigs, screens]
  );

  const permissoesFiltradas = useMemo(
    () =>
      permissoesDetalhadas.filter((permissao) => {
        if (filtroRole !== 'todos' && permissao.rolePadrao !== filtroRole) return false;
        if (
          filtroSetor !== 'todos' &&
          !(permissao.setores ?? []).some(
            (setor) => normalizeAccessValue(setor) === normalizeAccessValue(filtroSetor)
          )
        ) {
          return false;
        }
        if (
          filtroFuncao !== 'todos' &&
          !(permissao.funcoes ?? []).some(
            (funcao) => normalizeAccessValue(funcao) === normalizeAccessValue(filtroFuncao)
          )
        ) {
          return false;
        }
        if (
          filtroTela !== 'todos' &&
          !permissao.telasLiberadas.some(
            (tela) => normalizeAccessValue(tela) === normalizeAccessValue(filtroTela)
          )
        ) {
          return false;
        }
        if (
          filtroFuncionario !== 'todos' &&
          !profileMatchesEmployee(permissao, {
            funcionarioId: filtroFuncionario,
            setor: mapaFuncionarios.get(filtroFuncionario)?.setor,
            funcao: mapaFuncionarios.get(filtroFuncionario)?.funcao,
            empresaId: mapaFuncionarios.get(filtroFuncionario)?.empresaId,
            empresaNome: mapaFuncionarios.get(filtroFuncionario)?.empresaNome,
          })
        ) {
          return false;
        }

        return true;
      }),
    [
      filtroFuncao,
      filtroFuncionario,
      filtroRole,
      filtroSetor,
      filtroTela,
      mapaFuncionarios,
      permissoesDetalhadas,
    ]
  );

  const funcionariosFiltrados = useMemo(
    () =>
      funcionariosComPermissoes.filter((funcionario) => {
        if (filtroStatusPermissao === 'com' && !funcionario.temPermissao) return false;
        if (filtroStatusPermissao === 'sem' && funcionario.temPermissao) return false;
        if (
          filtroSetor !== 'todos' &&
          normalizeAccessValue(funcionario.setor) !== normalizeAccessValue(filtroSetor)
        ) {
          return false;
        }
        if (
          filtroFuncao !== 'todos' &&
          normalizeAccessValue(funcionario.funcao) !== normalizeAccessValue(filtroFuncao)
        ) {
          return false;
        }
        if (
          filtroFuncionario !== 'todos' &&
          funcionario.id !== filtroFuncionario
        ) {
          return false;
        }
        if (
          filtroRole !== 'todos' &&
          !funcionario.permissoesVinculadas.some(
            (permissao) => permissao.rolePadrao === filtroRole
          )
        ) {
          return false;
        }
        if (
          filtroTela !== 'todos' &&
          !funcionario.telasLiberadas.some(
            (tela) => normalizeAccessValue(tela) === normalizeAccessValue(filtroTela)
          )
        ) {
          return false;
        }

        return true;
      }),
    [
      filtroFuncao,
      filtroFuncionario,
      filtroRole,
      filtroSetor,
      filtroStatusPermissao,
      filtroTela,
      funcionariosComPermissoes,
    ]
  );

  const limparFormulario = () => {
    setForm(montarFormularioInicial());
  };

  const alternarPermissao = (permission: AppPermission) => {
    setForm((estadoAtual) => {
      const jaExiste = estadoAtual.permissoes.includes(permission);

      return {
        ...estadoAtual,
        permissoes: jaExiste
          ? estadoAtual.permissoes.filter((item) => item !== permission)
          : [...estadoAtual.permissoes, permission],
      };
    });
  };

  const alternarTexto = (
    campo: 'setores' | 'funcoes',
    valor: string
  ) => {
    setForm((estadoAtual) => {
      const jaExiste = estadoAtual[campo].some(
        (item) => normalizeAccessValue(item) === normalizeAccessValue(valor)
      );

      return {
        ...estadoAtual,
        [campo]: jaExiste
          ? estadoAtual[campo].filter(
              (item) => normalizeAccessValue(item) !== normalizeAccessValue(valor)
            )
          : [...estadoAtual[campo], valor],
      };
    });
  };

  const alternarId = (
    campo: 'empresasIds' | 'funcionariosIds',
    valor: string
  ) => {
    setForm((estadoAtual) => {
      const jaExiste = estadoAtual[campo].includes(valor);

      return {
        ...estadoAtual,
        [campo]: jaExiste
          ? estadoAtual[campo].filter((item) => item !== valor)
          : [...estadoAtual[campo], valor],
      };
    });
  };

  const redefinirPadrao = () => {
    setForm((estadoAtual) => ({
      ...estadoAtual,
      permissoes: (presetPermissions[estadoAtual.rolePadrao] ?? []).filter(
        (permission) => !PERMISSOES_AUTOMATICAS.includes(permission)
      ),
    }));
  };

  const editarPermissao = (permissao: PermissaoAcesso) => {
    setForm({
      id: permissao.id ?? null,
      nome: permissao.nome,
      rolePadrao: permissao.rolePadrao,
      permissoes: normalizarPermissoesEditaveis(permissao.permissoes),
      setores: [...(permissao.setores ?? [])].sort(compararTexto),
      funcoes: [...(permissao.funcoes ?? [])].sort(compararTexto),
      empresasIds: [...(permissao.empresasIds ?? [])],
      funcionariosIds: [...(permissao.funcionariosIds ?? [])],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const salvar = async () => {
    const nome = form.nome.replace(/\s+/g, ' ').trim();
    const permissoesSelecionadas = normalizarPermissoesEditaveis(form.permissoes);

    if (!nome) {
      Swal.fire('Atencao', 'Informe o nome da permissao de acesso.', 'warning');
      return;
    }

    if (permissoesSelecionadas.length === 0) {
      Swal.fire('Atencao', 'Selecione pelo menos uma tela para liberar.', 'warning');
      return;
    }

    const nomeDuplicado = permissoesAcesso.some(
      (permissao) =>
        permissao.id !== form.id &&
        permissao.nome.trim().toLocaleLowerCase('pt-BR') ===
          nome.toLocaleLowerCase('pt-BR')
    );

    if (nomeDuplicado) {
      Swal.fire('Atencao', 'Ja existe uma permissao com esse nome.', 'warning');
      return;
    }

    const setoresNormalizados = normalizarListaTexto(form.setores);
    const funcoesNormalizadas = normalizarListaTexto(form.funcoes);
    const empresasIds = Array.from(new Set(form.empresasIds)).filter((empresaId) =>
      mapaEmpresas.has(empresaId)
    );
    const empresasNomes = empresasIds
      .map((empresaId) => mapaEmpresas.get(empresaId)?.nome || '')
      .filter(Boolean)
      .sort(compararTexto);
    const funcionariosIds = Array.from(new Set(form.funcionariosIds)).filter((funcionarioId) =>
      mapaFuncionarios.has(funcionarioId)
    );
    const funcionariosNomes = funcionariosIds
      .map((funcionarioId) => mapaFuncionarios.get(funcionarioId)?.nome || '')
      .filter(Boolean)
      .sort(compararTexto);

    const payload = {
      nome,
      rolePadrao: form.rolePadrao,
      permissoes: resolvePermissionPresetPermissions(
        form.rolePadrao,
        permissoesSelecionadas,
        screens,
        presetConfigs
      ),
      setores: setoresNormalizados,
      funcoes: funcoesNormalizadas,
      empresasIds,
      empresasNomes,
      funcionariosIds,
      funcionariosNomes,
      atualizadoEm: new Date(),
    };

    try {
      setSalvando(true);

      if (form.id) {
        await updateDoc(doc(db, firestoreCollections.permissoesAcesso, form.id), payload);
        Swal.fire('Sucesso', 'Permissao de acesso atualizada.', 'success');
      } else {
        await addDoc(collection(db, firestoreCollections.permissoesAcesso), {
          ...payload,
          criadoEm: new Date(),
        });
        Swal.fire('Sucesso', 'Permissao de acesso criada.', 'success');
      }

      limparFormulario();
      await carregarDados();
    } catch (error: any) {
      Swal.fire(
        'Erro',
        error.message || 'Nao foi possivel salvar a permissao de acesso.',
        'error'
      );
    } finally {
      setSalvando(false);
    }
  };

  const excluirPermissao = async (permissao: PermissaoAcesso) => {
    if (!permissao.id) return;

    const confirmacao = await Swal.fire({
      title: 'Excluir permissao de acesso?',
      text: `Deseja realmente excluir "${permissao.nome}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Excluir',
      cancelButtonText: 'Cancelar',
    });

    if (!confirmacao.isConfirmed) return;

    try {
      await deleteDoc(doc(db, firestoreCollections.permissoesAcesso, permissao.id));
      Swal.fire('Sucesso', 'Permissao de acesso excluida.', 'success');

      if (form.id === permissao.id) {
        limparFormulario();
      }

      await carregarDados();
    } catch (error: any) {
      Swal.fire(
        'Erro',
        error.message || 'Nao foi possivel excluir a permissao de acesso.',
        'error'
      );
    }
  };

  if (carregando) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: 320 }}>
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Carregando...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-4">
      <div className="mb-4">
        <h1 className="text-primary mb-2">Permissoes</h1>
        <p className="text-muted mb-0">
          Crie permissoes de acesso com nome, regra padronizada, telas liberadas e
          vincule cada uma por funcionario, funcao, empresa ou setor.
        </p>
      </div>

      <div className="row g-3 mb-4">
        {papeisDisponiveis.map((papel) => (
          <div className="col-md-6 col-xl-4" key={papel}>
            <div className="border rounded p-3 h-100 bg-white">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <strong>{presetLabels[papel]}</strong>
                <span className="badge bg-light text-dark">Perfil padrao</span>
              </div>
              <div className="text-muted">{presetDescriptions[papel]}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="card p-4 mb-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div>
            <h2 className="text-primary mb-1">
              {form.id ? 'Editar permissao de acesso' : 'Nova permissao de acesso'}
            </h2>
            <p className="text-muted mb-0">
              Os dashboards sao liberados automaticamente conforme as telas escolhidas.
            </p>
          </div>

          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={redefinirPadrao}
            >
              Restaurar perfil padrao
            </button>
            <button
              type="button"
              className="btn btn-outline-dark btn-sm"
              onClick={limparFormulario}
            >
              Limpar
            </button>
          </div>
        </div>

        <div className="row g-3 mb-4">
          <div className="col-md-6">
            <label className="form-label">Nome da permissao</label>
            <input
              className="form-control"
              placeholder="Ex: Supervisao da Operacao"
              value={form.nome}
              onChange={(event) =>
                setForm((estadoAtual) => ({ ...estadoAtual, nome: event.target.value }))
              }
            />
          </div>

          <div className="col-md-6">
            <label className="form-label">Perfil padrao</label>
            <select
              className="form-select"
              value={form.rolePadrao}
              onChange={(event) => {
                const rolePadrao = event.target.value as PermissionPresetRole;

                setForm((estadoAtual) => ({
                  ...estadoAtual,
                  rolePadrao,
                  permissoes: (presetPermissions[rolePadrao] ?? []).filter(
                    (permission) => !PERMISSOES_AUTOMATICAS.includes(permission)
                  ),
                }));
              }}
            >
              {papeisDisponiveis.map((papel) => (
                <option key={papel} value={papel}>
                  {presetLabels[papel]} - {presetDescriptions[papel]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="row g-4">
          <div className="col-lg-6">
            <div className="border rounded p-3 h-100">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h3 className="h6 text-primary mb-0">Vincular por empresa</h3>
                <span className="badge bg-light text-dark">
                  {form.empresasIds.length} selecionada(s)
                </span>
              </div>
              <div style={{ maxHeight: 240, overflowY: 'auto' }}>
                {empresasDisponiveis.length === 0 ? (
                  <p className="text-muted mb-0">Nenhuma empresa disponivel.</p>
                ) : (
                  empresasDisponiveis.map((empresa) => (
                    <div className="form-check mt-2" key={empresa.id}>
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id={`empresa-${empresa.id}`}
                        checked={form.empresasIds.includes(empresa.id)}
                        onChange={() => alternarId('empresasIds', empresa.id)}
                      />
                      <label className="form-check-label" htmlFor={`empresa-${empresa.id}`}>
                        {empresa.nome}
                      </label>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="border rounded p-3 h-100">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h3 className="h6 text-primary mb-0">Vincular por funcao</h3>
                <span className="badge bg-light text-dark">
                  {form.funcoes.length} selecionada(s)
                </span>
              </div>
              <div style={{ maxHeight: 240, overflowY: 'auto' }}>
                {loadingFuncoes ? (
                  <p className="text-muted mb-0">Carregando funcoes...</p>
                ) : funcoesDisponiveis.length === 0 ? (
                  <p className="text-muted mb-0">Nenhuma funcao disponivel.</p>
                ) : (
                  funcoesDisponiveis.map((funcao) => (
                    <div className="form-check mt-2" key={funcao}>
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id={`funcao-${funcao}`}
                        checked={form.funcoes.some(
                          (item) => normalizeAccessValue(item) === normalizeAccessValue(funcao)
                        )}
                        onChange={() => alternarTexto('funcoes', funcao)}
                      />
                      <label className="form-check-label" htmlFor={`funcao-${funcao}`}>
                        {funcao}
                      </label>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="row g-4 mt-1">
          <div className="col-lg-6">
            <div className="border rounded p-3 h-100">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h3 className="h6 text-primary mb-0">Vincular por setor</h3>
                <span className="badge bg-light text-dark">
                  {form.setores.length} selecionado(s)
                </span>
              </div>
              <div style={{ maxHeight: 240, overflowY: 'auto' }}>
                {loadingSetores ? (
                  <p className="text-muted mb-0">Carregando setores...</p>
                ) : setoresDisponiveis.length === 0 ? (
                  <p className="text-muted mb-0">Nenhum setor disponivel.</p>
                ) : (
                  setoresDisponiveis.map((setor) => (
                    <div className="form-check mt-2" key={setor}>
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id={`setor-${setor}`}
                        checked={form.setores.some(
                          (item) => normalizeAccessValue(item) === normalizeAccessValue(setor)
                        )}
                        onChange={() => alternarTexto('setores', setor)}
                      />
                      <label className="form-check-label" htmlFor={`setor-${setor}`}>
                        {setor}
                      </label>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="border rounded p-3 h-100">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h3 className="h6 text-primary mb-0">Vincular por funcionario</h3>
                <span className="badge bg-light text-dark">
                  {form.funcionariosIds.length} selecionado(s)
                </span>
              </div>
              <div style={{ maxHeight: 240, overflowY: 'auto' }}>
                {funcionariosOrdenados.length === 0 ? (
                  <p className="text-muted mb-0">Nenhum funcionario cadastrado.</p>
                ) : (
                  funcionariosOrdenados.map((funcionario) => (
                    <div className="form-check mt-2" key={funcionario.id}>
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id={`funcionario-${funcionario.id}`}
                        checked={form.funcionariosIds.includes(funcionario.id)}
                        onChange={() => alternarId('funcionariosIds', funcionario.id)}
                      />
                      <label
                        className="form-check-label d-flex flex-column"
                        htmlFor={`funcionario-${funcionario.id}`}
                      >
                        <span>
                          {funcionario.nome}
                          {funcionario.ativo === false ? ' (inativo)' : ''}
                        </span>
                        <small className="text-muted">
                          {funcionario.funcao || 'Sem funcao'} • {funcionario.empresaNome || 'Sem empresa'} •{' '}
                          {funcionario.setor || 'Sem setor'}
                        </small>
                      </label>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="row g-4 mt-1">
          <div className="col-lg-6">
            <div className="border rounded p-3 h-100">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h3 className="h6 text-primary mb-0">Telas administrativas</h3>
                <span className="badge bg-light text-dark">
                  {
                    form.permissoes.filter((permission) =>
                      telasAdministrativas.some((screen) => screen.permission === permission)
                    ).length
                  }
                </span>
              </div>
              {telasAdministrativas.map((screen) => (
                <div className="form-check mt-2" key={screen.permission}>
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id={screen.permission}
                    checked={form.permissoes.includes(screen.permission)}
                    onChange={() => alternarPermissao(screen.permission)}
                  />
                  <label className="form-check-label" htmlFor={screen.permission}>
                    {screen.label}
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div className="col-lg-6">
            <div className="border rounded p-3 h-100">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h3 className="h6 text-primary mb-0">Telas operacionais</h3>
                <span className="badge bg-light text-dark">
                  {
                    form.permissoes.filter((permission) =>
                      telasOperacionais.some((screen) => screen.permission === permission)
                    ).length
                  }
                </span>
              </div>
              {telasOperacionais.map((screen) => (
                <div className="form-check mt-2" key={screen.permission}>
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id={screen.permission}
                    checked={form.permissoes.includes(screen.permission)}
                    onChange={() => alternarPermissao(screen.permission)}
                  />
                  <label className="form-check-label" htmlFor={screen.permission}>
                    {screen.label}
                  </label>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="alert alert-info mt-4 mb-0">
          Cada permissao pode ser ligada ao nome do funcionario, funcao, empresa ou
          setor. Se o colaborador combinar com qualquer um desses vinculos, ele recebe
          esse acesso.
        </div>

        <button
          type="button"
          className="btn btn-primary mt-4"
          onClick={salvar}
          disabled={salvando}
        >
          {salvando ? 'Salvando...' : form.id ? 'Salvar alteracoes' : 'Criar permissao'}
        </button>
      </div>

      <div className="card p-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <h2 className="text-primary mb-0">Consulta de permissoes</h2>
          <div className="d-flex gap-2 flex-wrap">
            <span className="badge bg-light text-dark">
              {permissoesAcesso.length} permissao(oes) criada(s)
            </span>
            <span className="badge bg-light text-dark">
              {
                funcionariosComPermissoes.filter((funcionario) => funcionario.temPermissao)
                  .length
              }{' '}
              funcionario(s) com permissao
            </span>
            <span className="badge bg-light text-dark">
              {
                funcionariosComPermissoes.filter((funcionario) => !funcionario.temPermissao)
                  .length
              }{' '}
              funcionario(s) sem permissao
            </span>
          </div>
        </div>

        <div className="row g-3 mb-4">
          <div className="col-md-4 col-lg-2">
            <label className="form-label">Setor</label>
            <select
              className="form-select"
              value={filtroSetor}
              onChange={(event) => setFiltroSetor(event.target.value)}
            >
              <option value="todos">Todos</option>
              {setoresDisponiveis.map((setor) => (
                <option key={setor} value={setor}>
                  {setor}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-4 col-lg-2">
            <label className="form-label">Funcao</label>
            <select
              className="form-select"
              value={filtroFuncao}
              onChange={(event) => setFiltroFuncao(event.target.value)}
            >
              <option value="todos">Todas</option>
              {funcoesDisponiveis.map((funcao) => (
                <option key={funcao} value={funcao}>
                  {funcao}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-4 col-lg-2">
            <label className="form-label">Tela</label>
            <select
              className="form-select"
              value={filtroTela}
              onChange={(event) => setFiltroTela(event.target.value)}
            >
              <option value="todos">Todas</option>
              {telasDisponiveis.map((tela) => (
                <option key={tela.permission} value={tela.label}>
                  {tela.label}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-4 col-lg-2">
            <label className="form-label">Funcionario</label>
            <select
              className="form-select"
              value={filtroFuncionario}
              onChange={(event) => setFiltroFuncionario(event.target.value)}
            >
              <option value="todos">Todos</option>
              {funcionariosOrdenados.map((funcionario) => (
                <option key={funcionario.id} value={funcionario.id}>
                  {funcionario.nome}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-4 col-lg-2">
            <label className="form-label">Role</label>
            <select
              className="form-select"
              value={filtroRole}
              onChange={(event) =>
                setFiltroRole(event.target.value as 'todos' | PermissionPresetRole)
              }
            >
              <option value="todos">Todas</option>
              {papeisDisponiveis.map((papel) => (
                <option key={papel} value={papel}>
                  {presetLabels[papel]}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-4 col-lg-2">
            <label className="form-label">Status</label>
            <select
              className="form-select"
              value={filtroStatusPermissao}
              onChange={(event) =>
                setFiltroStatusPermissao(event.target.value as FiltroStatusPermissao)
              }
            >
              <option value="todos">Todos</option>
              <option value="com">Com permissao</option>
              <option value="sem">Sem permissao</option>
            </select>
          </div>
        </div>

        <div className="row g-4">
          <div className="col-12">
            <h3 className="h4 text-primary mb-3">Permissoes criadas</h3>
            {permissoesFiltradas.length === 0 ? (
              <p className="text-muted mb-0">
                Nenhuma permissao criada encontrada com os filtros informados.
              </p>
            ) : (
              <div className="row g-3">
                {permissoesFiltradas.map((permissao) => (
                  <div className="col-12" key={permissao.id}>
                    <div className="border rounded p-3 h-100 bg-white">
                      <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                        <div>
                          <h3 className="h5 mb-1">{permissao.nome}</h3>
                          <div className="d-flex align-items-center gap-2 flex-wrap">
                            <span className="badge bg-primary">
                              {presetLabels[permissao.rolePadrao]}
                            </span>
                            <span className="badge bg-light text-dark">
                              {permissao.telasLiberadas.length} tela(s)
                            </span>
                            <span className="badge bg-light text-dark">
                              {(permissao.empresasIds ?? []).length} empresa(s)
                            </span>
                            <span className="badge bg-light text-dark">
                              {(permissao.funcoes ?? []).length} funcao(oes)
                            </span>
                            <span className="badge bg-light text-dark">
                              {(permissao.setores ?? []).length} setor(es)
                            </span>
                            <span className="badge bg-light text-dark">
                              {(permissao.funcionariosIds ?? []).length} funcionario(s)
                            </span>
                          </div>
                        </div>

                        <div className="d-flex gap-2">
                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm"
                            onClick={() => editarPermissao(permissao)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm"
                            onClick={() => void excluirPermissao(permissao)}
                          >
                            Excluir
                          </button>
                        </div>
                      </div>

                      <div className="mb-2">
                        <strong>Perfil padrao:</strong>{' '}
                        {presetDescriptions[permissao.rolePadrao]}
                      </div>

                      <div className="mb-2">
                        <strong>Empresas:</strong>{' '}
                        {permissao.empresasNomes.length > 0
                          ? permissao.empresasNomes.join(', ')
                          : 'Nenhuma empresa vinculada'}
                      </div>

                      <div className="mb-2">
                        <strong>Funcoes:</strong>{' '}
                        {(permissao.funcoes ?? []).length > 0
                          ? [...(permissao.funcoes ?? [])].sort(compararTexto).join(', ')
                          : 'Nenhuma funcao vinculada'}
                      </div>

                      <div className="mb-2">
                        <strong>Setores:</strong>{' '}
                        {(permissao.setores ?? []).length > 0
                          ? [...(permissao.setores ?? [])].sort(compararTexto).join(', ')
                          : 'Nenhum setor vinculado'}
                      </div>

                      <div className="mb-2">
                        <strong>Funcionarios:</strong>{' '}
                        {(permissao.funcionariosIds ?? []).length > 0
                          ? (permissao.funcionariosNomes ?? permissao.funcionariosIds).join(', ')
                          : 'Nenhum funcionario vinculado'}
                      </div>

                      <div className="mb-0">
                        <strong>Telas liberadas:</strong>{' '}
                        {permissao.telasLiberadas.length > 0
                          ? permissao.telasLiberadas.join(', ')
                          : 'Nenhuma tela selecionada'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="col-12 mt-4">
            <h3 className="h4 text-primary mb-3">Funcionarios com e sem permissoes</h3>
            {funcionariosFiltrados.length === 0 ? (
              <p className="text-muted mb-0">
                Nenhum funcionario encontrado com os filtros informados.
              </p>
            ) : (
              <div className="row g-3">
                {funcionariosFiltrados.map((funcionario) => (
                  <div className="col-12" key={funcionario.id}>
                    <div className="border rounded p-3 h-100 bg-white">
                      <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                        <div>
                          <h3 className="h5 mb-1">
                            {funcionario.nome}
                            {funcionario.ativo === false ? ' (inativo)' : ''}
                          </h3>
                          <div className="d-flex align-items-center gap-2 flex-wrap">
                            <span
                              className={`badge ${
                                funcionario.temPermissao ? 'bg-success' : 'bg-secondary'
                              }`}
                            >
                              {funcionario.temPermissao
                                ? 'Com permissao'
                                : 'Sem permissao'}
                            </span>
                            <span className="badge bg-light text-dark">
                              {funcionario.permissoesVinculadas.length} permissao(oes)
                            </span>
                            <span className="badge bg-light text-dark">
                              {funcionario.telasLiberadas.length} tela(s)
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mb-2">
                        <strong>Funcao:</strong> {funcionario.funcao || 'Sem funcao'}
                      </div>

                      <div className="mb-2">
                        <strong>Empresa:</strong> {funcionario.empresaNome || 'Sem empresa'}
                      </div>

                      <div className="mb-2">
                        <strong>Setor:</strong> {funcionario.setor || 'Sem setor'}
                      </div>

                      <div className="mb-2">
                        <strong>Permissoes vinculadas:</strong>{' '}
                        {funcionario.permissoesVinculadas.length > 0
                          ? funcionario.permissoesVinculadas.map((permissao) => permissao.nome).join(', ')
                          : 'Nenhuma permissao vinculada'}
                      </div>

                      <div className="mb-2">
                        <strong>Roles recebidas:</strong>{' '}
                        {funcionario.permissoesVinculadas.length > 0
                          ? Array.from(
                              new Set(
                                funcionario.permissoesVinculadas.map(
                                  (permissao) => presetLabels[permissao.rolePadrao]
                                )
                              )
                            ).join(', ')
                          : 'Nenhuma role vinculada'}
                      </div>

                      <div className="mb-0">
                        <strong>Telas liberadas:</strong>{' '}
                        {funcionario.telasLiberadas.length > 0
                          ? funcionario.telasLiberadas.join(', ')
                          : 'Nenhuma tela liberada'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PermissaoAdmin;
