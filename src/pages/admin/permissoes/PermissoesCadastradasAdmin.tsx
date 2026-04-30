import React, { useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import Swal from 'sweetalert2';
import {
  resolvePermissionPresetPermissions,
} from '../../../config/accessControl';
import { firestoreCollections } from '../../../config/firestoreCollections';
import { db } from '../../../firebaseConfig';
import { usePermissionMode } from '../../../hooks/usePermissionMode';
import {
  compararTexto,
  inferirRolePadrao,
  usePermissoesAcessoData,
} from '../../../hooks/usePermissoesAcessoData';
import {
  PermissaoAcesso,
  PermissionAction,
  PermissaoTela,
} from '../../../types/PermissaoAcesso';
import {
  normalizePermissionRules,
  rulesToPermissions,
} from '../../../utils/accessProfiles';

interface PermissaoCadastroForm {
  id?: string | null;
  nome: string;
  regrasTelas: PermissaoTela[];
}

const ACTION_LABELS: Record<PermissionAction, string> = {
  view: 'Visualizar',
  create: 'Criar',
  edit: 'Editar',
  delete: 'Excluir',
};

const ACTIONS_ORDER: PermissionAction[] = ['view', 'create', 'edit', 'delete'];
const PERMISSOES_AUTOMATICAS = ['dashboard_privado', 'dashboard_publico'] as const;

const ordenarRegrasTelas = (
  regrasTelas: PermissaoTela[],
  screensEditaveis: Array<{ permission: PermissaoTela['permission'] }>
) =>
  [...regrasTelas].sort(
    (a, b) =>
      screensEditaveis.findIndex((screen) => screen.permission === a.permission) -
      screensEditaveis.findIndex((screen) => screen.permission === b.permission)
  );

const formInicial: PermissaoCadastroForm = {
  nome: '',
  regrasTelas: [],
};

const PermissoesCadastradasAdmin: React.FC = () => {
  const { canEdit, isViewOnly } = usePermissionMode('permissoes');
  const {
    carregando,
    presetConfigs,
    screens,
    permissoesDetalhadas,
    telasAdministrativas,
    telasOperacionais,
    carregarDados,
  } = usePermissoesAcessoData();
  const [form, setForm] = useState<PermissaoCadastroForm>(formInicial);
  const [salvando, setSalvando] = useState(false);

  const screensEditaveis = useMemo(
    () =>
      screens.filter(
        (screen) => !PERMISSOES_AUTOMATICAS.includes(screen.permission as typeof PERMISSOES_AUTOMATICAS[number])
      ),
    [screens]
  );

  const totaisSelecionados = useMemo(
    () => ({
      administrativas: form.regrasTelas.filter((regra) =>
        telasAdministrativas.some((screen) => screen.permission === regra.permission)
      ).length,
      operacionais: form.regrasTelas.filter((regra) =>
        telasOperacionais.some((screen) => screen.permission === regra.permission)
      ).length,
    }),
    [form.regrasTelas, telasAdministrativas, telasOperacionais]
  );

  const atualizarAcaoTela = (
    permission: PermissaoTela['permission'],
    action: PermissionAction
  ) => {
    if (!canEdit) return;

    setForm((estadoAtual) => {
      const regraAtual = estadoAtual.regrasTelas.find((regra) => regra.permission === permission);
      const outrasRegras = estadoAtual.regrasTelas.filter((regra) => regra.permission !== permission);
      const acoesAtuais = regraAtual?.actions ?? [];
      const possuiAcao = acoesAtuais.includes(action);

      if (action === 'view') {
        if (possuiAcao) {
          return {
            ...estadoAtual,
            regrasTelas: outrasRegras,
          };
        }

        return {
          ...estadoAtual,
          regrasTelas: ordenarRegrasTelas(
            [...outrasRegras, { permission, actions: ['view'] }],
            screensEditaveis
          ),
        };
      }

      const novasAcoes = possuiAcao
        ? acoesAtuais.filter((item) => item !== action)
        : Array.from(new Set(['view', ...acoesAtuais, action])).filter(
            (item): item is PermissionAction => ACTIONS_ORDER.includes(item as PermissionAction)
          );

      if (novasAcoes.length === 0 || (novasAcoes.length === 1 && novasAcoes[0] === 'view')) {
        return {
          ...estadoAtual,
          regrasTelas: novasAcoes.includes('view')
            ? ordenarRegrasTelas(
                [...outrasRegras, { permission, actions: ['view'] }],
                screensEditaveis
              )
            : outrasRegras,
        };
      }

      return {
        ...estadoAtual,
        regrasTelas: ordenarRegrasTelas(
          [
            ...outrasRegras,
            {
              permission,
              actions: ACTIONS_ORDER.filter((item) => novasAcoes.includes(item)),
            },
          ],
          screensEditaveis
        ),
      };
    });
  };

  const limparFormulario = () => {
    if (!canEdit) return;
    setForm(formInicial);
  };

  const editarPermissao = (permissao: PermissaoAcesso) => {
    if (!canEdit) return;

    setForm({
      id: permissao.id ?? null,
      nome: permissao.nome,
      regrasTelas: normalizePermissionRules(
        permissao.regrasTelas,
        permissao.permissoes,
        permissao.rolePadrao,
        screens
      ).filter(
        (regra) => !PERMISSOES_AUTOMATICAS.includes(regra.permission as typeof PERMISSOES_AUTOMATICAS[number])
      ),
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const salvarPermissao = async () => {
    if (!canEdit) return;

    const nome = form.nome.replace(/\s+/g, ' ').trim();
    const permissoesLegadas = rulesToPermissions(form.regrasTelas);
    const rolePadrao = inferirRolePadrao(permissoesLegadas, screens);
    const regrasTelas = normalizePermissionRules(
      form.regrasTelas,
      [],
      rolePadrao,
      screens
    ).filter(
      (regra) => !PERMISSOES_AUTOMATICAS.includes(regra.permission as typeof PERMISSOES_AUTOMATICAS[number])
    );

    if (!nome) {
      Swal.fire('Atencao', 'Informe o nome da permissao.', 'warning');
      return;
    }

    if (regrasTelas.length === 0) {
      Swal.fire('Atencao', 'Selecione pelo menos uma tela para a permissao.', 'warning');
      return;
    }

    const nomeDuplicado = permissoesDetalhadas.some(
      (permissao) =>
        permissao.id !== form.id &&
        permissao.nome.trim().toLocaleLowerCase('pt-BR') ===
          nome.toLocaleLowerCase('pt-BR')
    );

    if (nomeDuplicado) {
      Swal.fire('Atencao', 'Ja existe uma permissao com esse nome.', 'warning');
      return;
    }

    const permissaoAtual = permissoesDetalhadas.find((permissao) => permissao.id === form.id);

    const payload: Omit<PermissaoAcesso, 'id'> & { atualizadoEm: Date; criadoEm?: Date } = {
      nome,
      rolePadrao,
      regrasTelas,
      permissoes: resolvePermissionPresetPermissions(
        rolePadrao,
        permissoesLegadas,
        screens,
        presetConfigs
      ),
      setores: permissaoAtual?.setores ?? [],
      funcoes: permissaoAtual?.funcoes ?? [],
      cargos: permissaoAtual?.cargos ?? [],
      empresasIds: permissaoAtual?.empresasIds ?? [],
      funcionariosIds: permissaoAtual?.funcionariosIds ?? [],
      empresasNomes: permissaoAtual?.empresasNomes ?? [],
      funcionariosNomes: permissaoAtual?.funcionariosNomes ?? [],
      atualizadoEm: new Date(),
    };

    try {
      setSalvando(true);

      if (form.id) {
        await updateDoc(doc(db, firestoreCollections.permissoesAcesso, form.id), payload);
        Swal.fire('Sucesso', 'Permissao atualizada com sucesso.', 'success');
      } else {
        await addDoc(collection(db, firestoreCollections.permissoesAcesso), {
          ...payload,
          criadoEm: new Date(),
        });
        Swal.fire('Sucesso', 'Permissao criada com sucesso.', 'success');
      }

      limparFormulario();
      await carregarDados();
    } catch (error: any) {
      Swal.fire('Erro', error.message || 'Nao foi possivel salvar a permissao.', 'error');
    } finally {
      setSalvando(false);
    }
  };

  const excluirPermissao = async (permissao: PermissaoAcesso) => {
    if (!canEdit || !permissao.id) return;

    const confirmacao = await Swal.fire({
      title: 'Excluir permissao?',
      text: `Deseja realmente excluir "${permissao.nome}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Excluir',
      cancelButtonText: 'Cancelar',
    });

    if (!confirmacao.isConfirmed) return;

    try {
      await deleteDoc(doc(db, firestoreCollections.permissoesAcesso, permissao.id));

      if (form.id === permissao.id) {
        limparFormulario();
      }

      Swal.fire('Sucesso', 'Permissao excluida com sucesso.', 'success');
      await carregarDados();
    } catch (error: any) {
      Swal.fire('Erro', error.message || 'Nao foi possivel excluir a permissao.', 'error');
    }
  };

  const renderGrupoTelas = (titulo: string, permissoesGrupo: typeof telasAdministrativas) => (
    <div className="col-lg-6">
      <div className="border rounded p-3 h-100">
        <h2 className="h6 text-primary mb-3">{titulo}</h2>

        <div className="d-flex align-items-center fw-semibold small text-muted border-bottom pb-2 mb-2">
          <div className="flex-grow-1">Tela</div>
          {ACTIONS_ORDER.map((action) => (
            <div key={action} style={{ width: 84, textAlign: 'center' }}>
              {ACTION_LABELS[action]}
            </div>
          ))}
        </div>

        {permissoesGrupo
          .sort((a, b) => compararTexto(a.label, b.label))
          .map((screen) => {
            const regra = form.regrasTelas.find((item) => item.permission === screen.permission);

            return (
              <div
                className="d-flex align-items-center border rounded px-2 py-2 mb-2"
                key={screen.permission}
              >
                <div className="flex-grow-1 pe-2">{screen.label}</div>
                {ACTIONS_ORDER.map((action) => (
                  <div key={action} style={{ width: 84, textAlign: 'center' }}>
                    <input
                      className="form-check-input"
                      type="checkbox"
                      checked={regra?.actions.includes(action) ?? false}
                      onChange={() => atualizarAcaoTela(screen.permission, action)}
                      disabled={!canEdit}
                    />
                  </div>
                ))}
              </div>
            );
          })}
      </div>
    </div>
  );

  if (carregando) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ height: '60vh' }}>
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Carregando...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="container mt-4 mb-5">
      <div className="card p-4 shadow-sm mb-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div>
            <h1 className="text-primary mb-1">Permissoes cadastradas</h1>
            <p className="text-muted mb-0">
              Monte a permissao por tela e acao. Depois, na aba de vinculos, o DP decide
              para quais setores, funcoes, cargos ou empresas ela vale.
            </p>
            {isViewOnly ? (
              <div className="alert alert-info mt-3 mb-0">
                Acesso em modo visualizador. Voce pode ver a listagem, mas nao pode criar ou alterar registros.
              </div>
            ) : null}
          </div>

          <span className="badge bg-light text-dark">
            {permissoesDetalhadas.length} permissao(oes) cadastrada(s)
          </span>
        </div>

        <div className="row g-3 mb-4">
          <div className="col-12">
            <label className="form-label">Nome da permissao</label>
            <input
              className="form-control"
              value={form.nome}
              onChange={(event) =>
                setForm((estadoAtual) => ({ ...estadoAtual, nome: event.target.value }))
              }
              placeholder="Ex: Coordenador de Operacao"
              disabled={!canEdit}
            />
          </div>
        </div>

        <div className="row g-4">
          {renderGrupoTelas('Telas administrativas', telasAdministrativas)}
          {renderGrupoTelas('Telas operacionais', telasOperacionais)}
        </div>

        <div className="alert alert-info mt-4 mb-0">
          Dashboards principais continuam automaticos. Ao liberar uma tela privada, o menu
          administrativo tambem e considerado no acesso final do usuario.
        </div>

        {canEdit ? (
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-4">
            <div className="d-flex gap-2 flex-wrap">
              <span className="badge bg-light text-dark">
                {totaisSelecionados.administrativas} tela(s) administrativas
              </span>
              <span className="badge bg-light text-dark">
                {totaisSelecionados.operacionais} tela(s) operacionais
              </span>
            </div>

            <div className="d-flex gap-2">
              {form.id ? (
                <button type="button" className="btn btn-outline-secondary" onClick={limparFormulario}>
                  Cancelar edicao
                </button>
              ) : null}
              <button
                type="button"
                className="btn btn-primary"
                onClick={salvarPermissao}
                disabled={salvando}
              >
                {salvando ? 'Salvando...' : form.id ? 'Salvar alteracoes' : 'Criar permissao'}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="card p-4 shadow-sm">
        <h2 className="text-primary mb-3">Lista de permissoes</h2>

        {permissoesDetalhadas.length === 0 ? (
          <p className="text-muted mb-0">Nenhuma permissao cadastrada ainda.</p>
        ) : (
          <div className="row g-3">
            {permissoesDetalhadas.map((permissao) => {
              const regras = normalizePermissionRules(
                permissao.regrasTelas,
                permissao.permissoes,
                permissao.rolePadrao,
                screens
              ).filter(
                (regra) =>
                  !PERMISSOES_AUTOMATICAS.includes(regra.permission as typeof PERMISSOES_AUTOMATICAS[number])
              );

              const resumoTelas = regras.map((regra) => {
                const tela = screens.find((screen) => screen.permission === regra.permission);
                const acoes = regra.actions.map((action) => ACTION_LABELS[action]).join(', ');

                return `${tela?.label || regra.permission}: ${acoes}`;
              });

              return (
                <div className="col-12" key={permissao.id}>
                  <div className="border rounded p-3 h-100 bg-white">
                    <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                      <div>
                        <h3 className="h5 mb-1">{permissao.nome}</h3>
                        <div className="d-flex gap-2 flex-wrap">
                          <span className="badge bg-primary">{permissao.rolePadrao.toUpperCase()}</span>
                          <span className="badge bg-light text-dark">
                            {regras.length} tela(s)
                          </span>
                          <span className="badge bg-light text-dark">
                            {(permissao.setores ?? []).length} setor(es)
                          </span>
                          <span className="badge bg-light text-dark">
                            {(permissao.cargos ?? []).length} cargo(s)
                          </span>
                        </div>
                      </div>

                      {canEdit ? (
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
                      ) : null}
                    </div>

                    <div className="mb-2">
                      <strong>Escopo atual:</strong>{' '}
                      {(permissao.setores ?? []).length > 0
                        ? `Setores ${[...(permissao.setores ?? [])].sort(compararTexto).join(', ')}`
                        : 'Escopo ainda nao vinculado'}
                    </div>

                    <div className="mb-0">
                      <strong>Telas e acoes:</strong>{' '}
                      {resumoTelas.length > 0 ? resumoTelas.join(' | ') : 'Nenhuma tela vinculada'}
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

export default PermissoesCadastradasAdmin;
