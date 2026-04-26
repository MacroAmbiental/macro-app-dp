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
  DEFAULT_APP_SCREENS,
  DEFAULT_PERMISSION_PRESET_PERMISSIONS,
  PERMISSION_PRESET_DESCRIPTIONS,
  PERMISSION_PRESET_LABELS,
  PermissionPresetRole,
  resolvePermissionPresetPermissions,
} from '../../config/accessControl';
import { usePermissionMode } from '../../hooks/usePermissionMode';
import { useSetores } from '../../hooks/useSetores';
import { PermissaoAcesso } from '../../types/PermissaoAcesso';
import { normalizeSectorName } from '../../utils/accessProfiles';

interface FuncionarioAcesso {
  id: string;
  nome: string;
  email: string;
  empresaNome?: string;
  funcao?: string;
  perfil?: string;
  setor?: string | null;
  usuarioEmail?: string | null;
  criarUsuario?: boolean;
  ativo?: boolean;
}

interface PermissaoAcessoForm {
  id?: string | null;
  nome: string;
  rolePadrao: PermissionPresetRole;
  permissoes: AppPermission[];
  setores: string[];
  funcionariosIds: string[];
}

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
  permissoes: DEFAULT_PERMISSION_PRESET_PERMISSIONS.operator.filter(
    (permission) => !PERMISSOES_AUTOMATICAS.includes(permission)
  ),
  setores: [],
  funcionariosIds: [],
};

const telasAdministrativas = DEFAULT_APP_SCREENS.filter(
  (screen) =>
    screen.area === 'private' && !PERMISSOES_AUTOMATICAS.includes(screen.permission)
);

const telasOperacionais = DEFAULT_APP_SCREENS.filter(
  (screen) =>
    screen.area === 'public' && !PERMISSOES_AUTOMATICAS.includes(screen.permission)
);

const compararTexto = (valorA: string, valorB: string) =>
  valorA.localeCompare(valorB, 'pt-BR', { sensitivity: 'base' });

const normalizarPermissoesEditaveis = (permissoes?: string[] | null) =>
  (permissoes ?? []).filter(
    (permission): permission is AppPermission =>
        DEFAULT_APP_SCREENS.some((screen) => screen.permission === permission) &&
      !PERMISSOES_AUTOMATICAS.includes(permission as AppPermission)
  );

const PermissaoAdmin: React.FC = () => {
  const { canEdit, isViewOnly } = usePermissionMode('permissoes');
  const [funcionarios, setFuncionarios] = useState<FuncionarioAcesso[]>([]);
  const [permissoesAcesso, setPermissoesAcesso] = useState<PermissaoAcesso[]>([]);
  const [form, setForm] = useState<PermissaoAcessoForm>(formInicial);
  const [salvando, setSalvando] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const { setores, loading: loadingSetores } = useSetores();

  const carregarDados = async () => {
    setCarregando(true);

    try {
      const [funcionariosSnapshot, permissoesSnapshot] = await Promise.all([
        getDocs(collection(db, firestoreCollections.funcionarios)),
        getDocs(collection(db, firestoreCollections.permissoesAcesso)),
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

      setFuncionarios(funcionariosCarregados);
      setPermissoesAcesso(permissoesCarregadas);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    void carregarDados();
  }, []);

  const mapaFuncionarios = useMemo(
    () => new Map(funcionarios.map((funcionario) => [funcionario.id, funcionario])),
    [funcionarios]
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

  const setoresDisponiveis = useMemo(() => {
    const setoresMap = new Map<string, string>();

    [...setores.map((setor) => setor.nome), ...funcionarios.map((funcionario) => funcionario.setor || '')]
      .forEach((nome) => {
        const nomeNormalizado = (nome || '').replace(/\s+/g, ' ').trim();

        if (!nomeNormalizado) return;

        const chave = normalizeSectorName(nomeNormalizado);

        if (!setoresMap.has(chave)) {
          setoresMap.set(chave, nomeNormalizado);
        }
      });

    return Array.from(setoresMap.values()).sort(compararTexto);
  }, [funcionarios, setores]);

  const limparFormulario = () => {
    if (!canEdit) return;

    setForm(formInicial);
  };

  const alternarPermissao = (permission: AppPermission) => {
    if (!canEdit) return;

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

  const alternarSetor = (setor: string) => {
    if (!canEdit) return;

    setForm((estadoAtual) => {
      const jaExiste = estadoAtual.setores.some(
        (item) => normalizeSectorName(item) === normalizeSectorName(setor)
      );

      return {
        ...estadoAtual,
        setores: jaExiste
          ? estadoAtual.setores.filter(
              (item) => normalizeSectorName(item) !== normalizeSectorName(setor)
            )
          : [...estadoAtual.setores, setor],
      };
    });
  };

  const alternarFuncionario = (funcionarioId: string) => {
    if (!canEdit) return;

    setForm((estadoAtual) => {
      const jaExiste = estadoAtual.funcionariosIds.includes(funcionarioId);

      return {
        ...estadoAtual,
        funcionariosIds: jaExiste
          ? estadoAtual.funcionariosIds.filter((item) => item !== funcionarioId)
          : [...estadoAtual.funcionariosIds, funcionarioId],
      };
    });
  };

  const redefinirPadrao = () => {
    if (!canEdit) return;

    setForm((estadoAtual) => ({
      ...estadoAtual,
      permissoes: DEFAULT_PERMISSION_PRESET_PERMISSIONS[estadoAtual.rolePadrao].filter(
        (permission) => !PERMISSOES_AUTOMATICAS.includes(permission)
      ),
    }));
  };

  const editarPermissao = (permissao: PermissaoAcesso) => {
    if (!canEdit) return;

    setForm({
      id: permissao.id ?? null,
      nome: permissao.nome,
      rolePadrao: permissao.rolePadrao,
      permissoes: normalizarPermissoesEditaveis(permissao.permissoes),
      setores: [...(permissao.setores ?? [])].sort(compararTexto),
      funcionariosIds: [...(permissao.funcionariosIds ?? [])],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const salvar = async () => {
    if (!canEdit) {
      Swal.fire('Acesso somente leitura', 'Você não pode salvar alterações nesta tela.', 'info');
      return;
    }

    const nome = form.nome.replace(/\s+/g, ' ').trim();
    const permissoesSelecionadas = normalizarPermissoesEditaveis(form.permissoes);

    if (!nome) {
      Swal.fire('Atenção', 'Informe o nome da permissão de acesso.', 'warning');
      return;
    }

    if (permissoesSelecionadas.length === 0) {
      Swal.fire('Atenção', 'Selecione pelo menos uma tela para liberar.', 'warning');
      return;
    }

    const nomeDuplicado = permissoesAcesso.some(
      (permissao) =>
        permissao.id !== form.id &&
        permissao.nome.trim().toLocaleLowerCase('pt-BR') ===
          nome.toLocaleLowerCase('pt-BR')
    );

    if (nomeDuplicado) {
      Swal.fire('Atenção', 'Já existe uma permissão com esse nome.', 'warning');
      return;
    }

    const setoresNormalizados = Array.from(
      new Set(
        form.setores
          .map((setor) => (setor || '').replace(/\s+/g, ' ').trim())
          .filter(Boolean)
      )
    ).sort(compararTexto);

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
        permissoesSelecionadas
      ),
      setores: setoresNormalizados,
      funcionariosIds,
      funcionariosNomes,
      atualizadoEm: new Date(),
    };

    try {
      setSalvando(true);

      if (form.id) {
        await updateDoc(doc(db, firestoreCollections.permissoesAcesso, form.id), payload);
        Swal.fire('Sucesso', 'Permissão de acesso atualizada.', 'success');
      } else {
        await addDoc(collection(db, firestoreCollections.permissoesAcesso), {
          ...payload,
          criadoEm: new Date(),
        });
        Swal.fire('Sucesso', 'Permissão de acesso criada.', 'success');
      }

      limparFormulario();
      await carregarDados();
    } catch (error: any) {
      Swal.fire(
        'Erro',
        error.message || 'Não foi possível salvar a permissão de acesso.',
        'error'
      );
    } finally {
      setSalvando(false);
    }
  };

  const excluirPermissao = async (permissao: PermissaoAcesso) => {
    if (!canEdit) {
      Swal.fire('Acesso somente leitura', 'Você não pode excluir registros nesta tela.', 'info');
      return;
    }

    if (!permissao.id) return;

    const confirmacao = await Swal.fire({
      title: 'Excluir permissão de acesso?',
      text: `Deseja realmente excluir "${permissao.nome}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Excluir',
      cancelButtonText: 'Cancelar',
    });

    if (!confirmacao.isConfirmed) return;

    try {
      await deleteDoc(doc(db, firestoreCollections.permissoesAcesso, permissao.id));
      Swal.fire('Sucesso', 'Permissão de acesso excluída.', 'success');

      if (form.id === permissao.id) {
        limparFormulario();
      }

      await carregarDados();
    } catch (error: any) {
      Swal.fire(
        'Erro',
        error.message || 'Não foi possível excluir a permissão de acesso.',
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
        <h1 className="text-primary mb-2">Permissões</h1>
        <p className="text-muted mb-0">
          Crie permissões de acesso com nome, regra padronizada, telas liberadas e
          vincule cada uma a setores, funcionários e funções.
        </p>
        {isViewOnly ? (
          <div className="alert alert-warning mt-3 mb-0">
            Modo visualizador ativo: você pode consultar os dados, mas não pode alterar ou salvar.
          </div>
        ) : null}
      </div>

      <div className="row g-3 mb-4">
        {papeisDisponiveis.map((papel) => (
          <div className="col-md-6 col-xl-4" key={papel}>
            <div className="border rounded p-3 h-100 bg-white">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <strong>{PERMISSION_PRESET_LABELS[papel]}</strong>
                <span className="badge bg-light text-dark text-uppercase">{papel}</span>
              </div>
              <div className="text-muted">{PERMISSION_PRESET_DESCRIPTIONS[papel]}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="card p-4 mb-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div>
            <h2 className="text-primary mb-1">
              {form.id ? 'Editar permissão de acesso' : 'Nova permissão de acesso'}
            </h2>
            <p className="text-muted mb-0">
              Os dashboards são liberados automaticamente conforme as telas escolhidas.
            </p>
          </div>

          <div className="d-flex gap-2">
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={redefinirPadrao}>
              Restaurar role padrão
            </button>
            <button type="button" className="btn btn-outline-dark btn-sm" onClick={limparFormulario} disabled={!canEdit}>
              Limpar
            </button>
          </div>
        </div>

        <fieldset disabled={!canEdit}>

        <div className="row g-3 mb-4">
          <div className="col-md-6">
            <label className="form-label">Nome da permissão</label>
            <input
              className="form-control"
              placeholder="Ex: Supervisão da Operação"
              value={form.nome}
              onChange={(event) =>
                setForm((estadoAtual) => ({ ...estadoAtual, nome: event.target.value }))
              }
            />
          </div>

          <div className="col-md-6">
            <label className="form-label">Role padronizada</label>
            <select
              className="form-select"
              value={form.rolePadrao}
              onChange={(event) => {
                const rolePadrao = event.target.value as PermissionPresetRole;

                setForm((estadoAtual) => ({
                  ...estadoAtual,
                  rolePadrao,
                  permissoes: DEFAULT_PERMISSION_PRESET_PERMISSIONS[rolePadrao].filter(
                    (permission) => !PERMISSOES_AUTOMATICAS.includes(permission)
                  ),
                }));
              }}
            >
              {papeisDisponiveis.map((papel) => (
                <option key={papel} value={papel}>
                  {PERMISSION_PRESET_LABELS[papel]} - {PERMISSION_PRESET_DESCRIPTIONS[papel]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="row g-4">
          <div className="col-lg-6">
            <div className="border rounded p-3 h-100">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h3 className="h6 text-primary mb-0">Vincular aos setores</h3>
                <span className="badge bg-light text-dark">
                  {form.setores.length} selecionado(s)
                </span>
              </div>
              <div style={{ maxHeight: 260, overflowY: 'auto' }}>
                {loadingSetores ? (
                  <p className="text-muted mb-0">Carregando setores...</p>
                ) : setoresDisponiveis.length === 0 ? (
                  <p className="text-muted mb-0">Nenhum setor disponível.</p>
                ) : (
                  setoresDisponiveis.map((setor) => (
                    <div className="form-check mt-2" key={setor}>
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id={`setor-${setor}`}
                        checked={form.setores.some(
                          (item) => normalizeSectorName(item) === normalizeSectorName(setor)
                        )}
                        onChange={() => alternarSetor(setor)}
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
                <h3 className="h6 text-primary mb-0">Vincular aos funcionários</h3>
                <span className="badge bg-light text-dark">
                  {form.funcionariosIds.length} selecionado(s)
                </span>
              </div>
              <div style={{ maxHeight: 260, overflowY: 'auto' }}>
                {funcionariosOrdenados.length === 0 ? (
                  <p className="text-muted mb-0">Nenhum funcionário cadastrado.</p>
                ) : (
                  funcionariosOrdenados.map((funcionario) => (
                    <div className="form-check mt-2" key={funcionario.id}>
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id={`funcionario-${funcionario.id}`}
                        checked={form.funcionariosIds.includes(funcionario.id)}
                        onChange={() => alternarFuncionario(funcionario.id)}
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
                          {funcionario.setor || 'Sem setor'}{' '}
                          {funcionario.usuarioEmail ? `• ${funcionario.usuarioEmail}` : ''}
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
          Cada permissão de acesso pode ser atribuída a um ou mais setores e também a
          funcionários específicos.
        </div>

        <button type="button" className="btn btn-primary mt-4" onClick={salvar} disabled={salvando}>
          {salvando ? 'Salvando...' : form.id ? 'Salvar alterações' : 'Criar permissão'}
        </button>
        </fieldset>
      </div>

      <div className="card p-4">
        <h2 className="text-primary mb-3">Permissões cadastradas</h2>

        {permissoesAcesso.length === 0 ? (
          <p className="text-muted mb-0">Nenhuma permissão de acesso cadastrada ainda.</p>
        ) : (
          <div className="row g-3">
            {permissoesAcesso.map((permissao) => {
              const telasLiberadas = normalizarPermissoesEditaveis(permissao.permissoes)
                .map(
                  (permission) =>
                    DEFAULT_APP_SCREENS.find((screen) => screen.permission === permission)?.label ||
                    permission
                )
                .sort(compararTexto);

              return (
                <div className="col-12" key={permissao.id}>
                  <div className="border rounded p-3 h-100 bg-white">
                    <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                      <div>
                        <h3 className="h5 mb-1">{permissao.nome}</h3>
                        <div className="d-flex align-items-center gap-2 flex-wrap">
                          <span className="badge bg-primary">
                            {PERMISSION_PRESET_LABELS[permissao.rolePadrao]}
                          </span>
                          <span className="badge bg-light text-dark">
                            {telasLiberadas.length} tela(s)
                          </span>
                          <span className="badge bg-light text-dark">
                            {(permissao.setores ?? []).length} setor(es)
                          </span>
                          <span className="badge bg-light text-dark">
                            {(permissao.funcionariosIds ?? []).length} funcionário(s)
                          </span>
                        </div>
                      </div>

                      <div className="d-flex gap-2">
                        <button
                          type="button"
                          className="btn btn-outline-primary btn-sm"
                          onClick={() => editarPermissao(permissao)}
                          disabled={!canEdit}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm"
                          onClick={() => void excluirPermissao(permissao)}
                          disabled={!canEdit}
                        >
                          Excluir
                        </button>
                      </div>
                    </div>

                    <div className="mb-2">
                      <strong>Role padrão:</strong>{' '}
                      {PERMISSION_PRESET_DESCRIPTIONS[permissao.rolePadrao]}
                    </div>

                    <div className="mb-2">
                      <strong>Setores:</strong>{' '}
                      {(permissao.setores ?? []).length > 0
                        ? [...(permissao.setores ?? [])].sort(compararTexto).join(', ')
                        : 'Nenhum setor vinculado'}
                    </div>

                    <div className="mb-2">
                      <strong>Funcionários:</strong>{' '}
                      {(permissao.funcionariosIds ?? []).length > 0
                        ? (permissao.funcionariosNomes ?? permissao.funcionariosIds)
                            .join(', ')
                        : 'Nenhum funcionário vinculado'}
                    </div>

                    <div className="mb-0">
                      <strong>Telas liberadas:</strong>{' '}
                      {telasLiberadas.length > 0
                        ? telasLiberadas.join(', ')
                        : 'Nenhuma tela selecionada'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default PermissaoAdmin;
