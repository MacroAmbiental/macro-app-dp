import React, { useMemo, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import Swal from 'sweetalert2';
import { AppPermission, resolvePermissionPresetPermissions } from '../../../config/accessControl';
import { firestoreCollections } from '../../../config/firestoreCollections';
import { db } from '../../../firebaseConfig';
import { usePermissionMode } from '../../../hooks/usePermissionMode';
import {
  compararTexto,
  usePermissoesAcessoData,
} from '../../../hooks/usePermissoesAcessoData';
import {
  PermissaoAcesso,
  PermissionAction,
  PermissaoTela,
  RegraEscopoPermissao,
} from '../../../types/PermissaoAcesso';
import {
  formatScopeRuleLabel,
  normalizeAccessValue,
  normalizePermissionRules,
  normalizeScopeRules,
  rulesToPermissions,
} from '../../../utils/accessProfiles';

type ModoVinculo = 'padrao' | 'especifico';

interface VinculoForm {
  permissaoId: string;
  modo: ModoVinculo;
  setores: string[];
  funcoes: string[];
  cargos: string[];
  empresasIds: string[];
  funcionariosIds: string[];
  regrasEscopo: RegraEscopoPermissao[];
  regrasTelas: PermissaoTela[];
}

const formInicial: VinculoForm = {
  permissaoId: '',
  modo: 'padrao',
  setores: [],
  funcoes: [],
  cargos: [],
  empresasIds: [],
  funcionariosIds: [],
  regrasEscopo: [],
  regrasTelas: [],
};

const regraEscopoInicial: RegraEscopoPermissao = {
  setor: '',
  funcao: '',
  cargo: '',
  empresaId: '',
  empresaNome: '',
  funcionarioId: '',
  funcionarioNome: '',
};

const ACTION_LABELS: Record<PermissionAction, string> = {
  view: 'Visualizacao',
  create: 'Criacao',
  edit: 'Edicao',
  delete: 'Exclusao',
};

const ACTIONS_ORDER: PermissionAction[] = ['view', 'create', 'edit', 'delete'];
const PERMISSOES_AUTOMATICAS = ['dashboard_privado', 'dashboard_publico'] as const;

const PermissoesVinculosAdmin: React.FC = () => {
  const { canEdit } = usePermissionMode('permissoes');
  const {
    carregando,
    loadingCatalogos,
    permissoesDetalhadas,
    setoresDisponiveis,
    funcoesDisponiveis,
    cargosDisponiveis,
    empresasDisponiveis,
    funcionarios,
    screens,
    carregarDados,
  } = usePermissoesAcessoData();
  const [form, setForm] = useState<VinculoForm>(formInicial);
  const [salvando, setSalvando] = useState(false);
  const [draggingPermission, setDraggingPermission] = useState<string | null>(null);

  const permissaoSelecionada = useMemo(
    () => permissoesDetalhadas.find((permissao) => permissao.id === form.permissaoId) ?? null,
    [form.permissaoId, permissoesDetalhadas]
  );

  const telasDisponiveis = useMemo(() => {
    if (!permissaoSelecionada) {
      return [];
    }

    const permissoesCadastradas = new Set<AppPermission>(
      normalizePermissionRules(
        permissaoSelecionada.regrasTelas,
        permissaoSelecionada.permissoes,
        permissaoSelecionada.rolePadrao,
        screens
      )
        .filter(
          (regra) =>
            !PERMISSOES_AUTOMATICAS.includes(
              regra.permission as (typeof PERMISSOES_AUTOMATICAS)[number]
            )
        )
        .map((regra) => regra.permission)
    );

    return screens
      .filter(
        (screen) =>
          !PERMISSOES_AUTOMATICAS.includes(
            screen.permission as (typeof PERMISSOES_AUTOMATICAS)[number]
          ) && permissoesCadastradas.has(screen.permission)
      )
      .sort((a, b) => compararTexto(a.label, b.label));
  }, [permissaoSelecionada, screens]);

  const funcionariosOrdenados = useMemo(
    () => [...funcionarios].sort((a, b) => compararTexto(a.nome, b.nome)),
    [funcionarios]
  );

  const gerenciadoresDisponiveis = useMemo(() => {
    if (form.setores.length === 0) return funcionariosOrdenados;

    return funcionariosOrdenados.filter((funcionario) =>
      form.setores.some(
        (setor) => normalizeAccessValue(setor) === normalizeAccessValue(funcionario.setor)
      )
    );
  }, [form.setores, funcionariosOrdenados]);

  const carregarPermissao = (permissao: PermissaoAcesso) => {
    if (!canEdit) return;

    const regrasEscopo = normalizeScopeRules(permissao.regrasEscopo);
    const modo: ModoVinculo = regrasEscopo.length > 0 ? 'especifico' : 'padrao';

    setForm({
      permissaoId: permissao.id || '',
      modo,
      setores: [...(permissao.setores ?? [])].sort(compararTexto),
      funcoes: [...(permissao.funcoes ?? [])].sort(compararTexto),
      cargos: [...(permissao.cargos ?? [])].sort(compararTexto),
      empresasIds: [...(permissao.empresasIds ?? [])],
      funcionariosIds: [...(permissao.funcionariosIds ?? [])],
      regrasEscopo,
      regrasTelas: normalizePermissionRules(
        permissao.regrasTelas,
        permissao.permissoes,
        permissao.rolePadrao,
        screens
      ).filter(
        (regra) =>
          !PERMISSOES_AUTOMATICAS.includes(
            regra.permission as (typeof PERMISSOES_AUTOMATICAS)[number]
          )
      ),
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const limparFormulario = () => {
    if (!canEdit) return;
    setForm(formInicial);
  };

  const alternarTexto = (campo: 'setores' | 'funcoes' | 'cargos', valor: string) => {
    if (!canEdit) return;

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

  const alternarEmpresa = (empresaId: string) => {
    if (!canEdit) return;

    setForm((estadoAtual) => {
      const jaExiste = estadoAtual.empresasIds.includes(empresaId);

      return {
        ...estadoAtual,
        empresasIds: jaExiste
          ? estadoAtual.empresasIds.filter((item) => item !== empresaId)
          : [...estadoAtual.empresasIds, empresaId],
      };
    });
  };

  const alternarGerenciador = (funcionarioId: string) => {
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

  const adicionarRegraEscopo = () => {
    if (!canEdit) return;

    setForm((estadoAtual) => ({
      ...estadoAtual,
      regrasEscopo: [...estadoAtual.regrasEscopo, { ...regraEscopoInicial }],
    }));
  };

  const removerRegraEscopo = (index: number) => {
    if (!canEdit) return;

    setForm((estadoAtual) => ({
      ...estadoAtual,
      regrasEscopo: estadoAtual.regrasEscopo.filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const atualizarRegraEscopo = (
    index: number,
    campo: keyof RegraEscopoPermissao,
    valor: string
  ) => {
    if (!canEdit) return;

    setForm((estadoAtual) => ({
      ...estadoAtual,
      regrasEscopo: estadoAtual.regrasEscopo.map((regra, itemIndex) => {
        if (itemIndex !== index) return regra;

        if (campo === 'empresaId') {
          const empresa = empresasDisponiveis.find((item) => item.id === valor);
          return {
            ...regra,
            empresaId: valor,
            empresaNome: empresa?.nome || '',
          };
        }

        if (campo === 'funcionarioId') {
          const funcionario = funcionariosOrdenados.find((item) => item.id === valor);
          return {
            ...regra,
            funcionarioId: valor,
            funcionarioNome: funcionario?.nome || '',
          };
        }

        return {
          ...regra,
          [campo]: valor,
        };
      }),
    }));
  };

  const atualizarAcaoTela = (
    permission: PermissaoTela['permission'],
    action: PermissionAction
  ) => {
    if (!canEdit) return;

    setForm((estadoAtual) => {
      const regraAtual = estadoAtual.regrasTelas.find((regra) => regra.permission === permission);
      const outrasRegras = estadoAtual.regrasTelas.filter(
        (regra) => regra.permission !== permission
      );
      const acoesAtuais = regraAtual?.actions ?? [];

      const novasAcoes = Array.from(new Set(['view', ...acoesAtuais, action])).filter(
        (item): item is PermissionAction => ACTIONS_ORDER.includes(item as PermissionAction)
      );

      return {
        ...estadoAtual,
        regrasTelas: [
          ...outrasRegras,
          {
            permission,
            actions: ACTIONS_ORDER.filter((item) => novasAcoes.includes(item)),
          },
        ],
      };
    });
  };

  const salvarVinculos = async () => {
    if (!canEdit) return;

    if (!permissaoSelecionada?.id) {
      Swal.fire('Atencao', 'Selecione uma permissao para vincular.', 'warning');
      return;
    }

    const regrasTelasBase = normalizePermissionRules(
      form.regrasTelas,
      [],
      permissaoSelecionada.rolePadrao,
      screens
    ).filter(
      (regra) =>
        !PERMISSOES_AUTOMATICAS.includes(regra.permission as (typeof PERMISSOES_AUTOMATICAS)[number])
    );

    if (regrasTelasBase.length === 0) {
      Swal.fire('Atencao', 'Arraste pelo menos uma tela para um quadrinho de permissao.', 'warning');
      return;
    }

    if (form.modo === 'padrao' && form.setores.length === 0) {
      Swal.fire('Atencao', 'Selecione pelo menos um setor no caminho padrao.', 'warning');
      return;
    }

    if (form.modo === 'padrao' && form.funcionariosIds.length === 0) {
      Swal.fire('Atencao', 'Selecione pelo menos um gerenciador para o setor.', 'warning');
      return;
    }

    if (form.modo === 'especifico' && normalizeScopeRules(form.regrasEscopo).length === 0) {
      Swal.fire('Atencao', 'Adicione pelo menos uma regra no caminho especifico.', 'warning');
      return;
    }

    const empresasNomes = empresasDisponiveis
      .filter((empresa) => form.empresasIds.includes(empresa.id))
      .map((empresa) => empresa.nome)
      .sort(compararTexto);

    const funcionariosIds =
      form.modo === 'padrao'
        ? gerenciadoresDisponiveis
            .filter((funcionario) => form.funcionariosIds.includes(funcionario.id))
            .map((funcionario) => funcionario.id)
        : [...(permissaoSelecionada.funcionariosIds ?? [])];

    const funcionariosNomes = funcionariosOrdenados
      .filter((funcionario) => funcionariosIds.includes(funcionario.id))
      .map((funcionario) => funcionario.nome)
      .sort(compararTexto);

    const regrasEscopo =
      form.modo === 'especifico' ? normalizeScopeRules(form.regrasEscopo) : [];

    const regrasTelasComObrigatoriaFuncionarios =
      form.modo === 'padrao'
        ? (() => {
            const regraFuncionarios = regrasTelasBase.find(
              (regra) => regra.permission === 'funcionarios'
            );

            if (regraFuncionarios) {
              return regrasTelasBase.map((regra) =>
                regra.permission === 'funcionarios'
                  ? {
                      ...regra,
                      actions: ACTIONS_ORDER.filter((action) =>
                        ['view', 'create', ...regra.actions].includes(action)
                      ),
                    }
                  : regra
              );
            }

            return [
              ...regrasTelasBase,
              {
                permission: 'funcionarios',
                actions: ['view', 'create'],
              } satisfies PermissaoTela,
            ];
          })()
        : regrasTelasBase;

    const payload = {
      setores: [...form.setores].sort(compararTexto),
      funcoes: form.modo === 'especifico' ? [...form.funcoes].sort(compararTexto) : [],
      cargos: form.modo === 'especifico' ? [...form.cargos].sort(compararTexto) : [],
      empresasIds: form.modo === 'especifico' ? [...form.empresasIds] : [],
      empresasNomes: form.modo === 'especifico' ? empresasNomes : [],
      funcionariosIds,
      funcionariosNomes,
      regrasEscopo,
      regrasTelas: regrasTelasComObrigatoriaFuncionarios,
      permissoes: resolvePermissionPresetPermissions(
        permissaoSelecionada.rolePadrao,
        rulesToPermissions(regrasTelasComObrigatoriaFuncionarios),
        screens
      ),
      atualizadoEm: new Date(),
    };

    try {
      setSalvando(true);

      await updateDoc(doc(db, firestoreCollections.permissoesAcesso, permissaoSelecionada.id), payload);

      Swal.fire(
        'Sucesso',
        form.modo === 'padrao'
          ? 'Vinculo padrao salvo. Os gerenciadores do setor poderao pre-cadastrar funcionarios apenas do proprio setor.'
          : 'Vinculo especifico salvo com sucesso.',
        'success'
      );
      await carregarDados();
    } catch (error: any) {
      Swal.fire('Erro', error.message || 'Nao foi possivel salvar os vinculos.', 'error');
    } finally {
      setSalvando(false);
    }
  };

  const renderSelecaoModo = () => (
    <div className="row g-3 mb-4">
      {[
        {
          modo: 'padrao' as const,
          titulo: 'Etapa 1: Vincular por caminho padrao',
          descricao:
            'Ideal para gerenciadores de setor. Voce escolhe o setor, o gerenciador e distribui as telas nas caixas de visualizacao, criacao, edicao e exclusao.',
        },
        {
          modo: 'especifico' as const,
          titulo: 'Etapa 1: Vincular por caminho especifico',
          descricao:
            'Use quando a permissao depender de combinacoes como setor + funcao, setor + cargo ou empresa + funcionario.',
        },
      ].map((opcao) => {
        const ativo = form.modo === opcao.modo;

        return (
          <div className="col-md-6" key={opcao.modo}>
            <button
              type="button"
              className={`w-100 text-start border rounded p-4 ${
                ativo ? 'border-primary bg-primary-subtle' : 'bg-white'
              }`}
              onClick={() =>
                canEdit &&
                setForm((estadoAtual) => ({
                  ...estadoAtual,
                  modo: opcao.modo,
                }))
              }
              style={{ minHeight: 160 }}
            >
              <h2 className="h5 text-primary mb-2">{opcao.titulo}</h2>
              <p className="text-muted mb-0">{opcao.descricao}</p>
            </button>
          </div>
        );
      })}
    </div>
  );

  const renderTelasArrastaveis = () => (
    <div className="card border-0 bg-light p-3 mb-4">
      <div className="mb-3">
        <h2 className="h5 text-primary mb-1">Etapa 4: Distribua as telas por acao</h2>
        <p className="text-muted mb-0">
          Arraste as telas disponiveis para os quadrinhos de visualizacao, criacao, edicao ou exclusao.
          Se uma tela nao for arrastada para nenhuma role, o usuario simplesmente nao vera essa tela.
        </p>
      </div>

      <div className="border rounded bg-white p-3 mb-3">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
          <div className="fw-semibold">Telas disponiveis para arrastar</div>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={() =>
              setForm((estadoAtual) => ({
                ...estadoAtual,
                regrasTelas: [],
              }))
            }
          >
            Limpar distribuicao
          </button>
        </div>
        <div className="d-flex flex-wrap gap-2">
          {telasDisponiveis.map((screen) => (
            <button
              type="button"
              key={screen.permission}
              draggable
              className="btn btn-outline-primary btn-sm"
              onDragStart={() => setDraggingPermission(screen.permission)}
              onDragEnd={() => setDraggingPermission(null)}
            >
              {screen.label}
            </button>
          ))}
        </div>
      </div>

      <div className="row g-3">
        {ACTIONS_ORDER.map((action) => (
          <div className="col-md-6 col-xl-3" key={action}>
            <div
              className="border rounded bg-white p-3 h-100"
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => {
                if (!draggingPermission) return;
                atualizarAcaoTela(
                  draggingPermission as PermissaoTela['permission'],
                  action
                );
                setDraggingPermission(null);
              }}
              style={{ minHeight: 240 }}
            >
              <div className="d-flex justify-content-between align-items-center mb-3">
                <strong>{ACTION_LABELS[action]}</strong>
                <span className="badge bg-light text-dark">
                  {
                    form.regrasTelas.filter((regra) => regra.actions.includes(action)).length
                  }
                </span>
              </div>

              <div className="text-muted small mb-2">
                Arraste uma tela para liberar {ACTION_LABELS[action].toLowerCase()}.
              </div>

              <div className="d-flex flex-column gap-2">
                {form.regrasTelas
                  .filter((regra) => regra.actions.includes(action))
                  .sort((a, b) => {
                    const labelA =
                      telasDisponiveis.find((screen) => screen.permission === a.permission)?.label ||
                      a.permission;
                    const labelB =
                      telasDisponiveis.find((screen) => screen.permission === b.permission)?.label ||
                      b.permission;
                    return compararTexto(labelA, labelB);
                  })
                  .map((regra) => {
                    const screen = telasDisponiveis.find(
                      (item) => item.permission === regra.permission
                    );

                    return (
                      <div
                        key={`${action}-${regra.permission}`}
                        className="border rounded p-2 bg-light"
                      >
                        <span>{screen?.label || regra.permission}</span>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="alert alert-info mt-3 mb-0">
        Todo gerenciador com essa permissao passa a poder pre-cadastrar funcionarios do proprio setor.
        O DP continua aprovando ou rejeitando na fila administrativa.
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
      {canEdit ? (
        <div className="card p-4 shadow-sm mb-4">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <div>
              <h1 className="text-primary mb-1">Vinculo de permissoes</h1>
              <p className="text-muted mb-0">
                Escolha a permissao, defina o caminho de vinculacao e monte as telas que esse perfil pode operar.
              </p>
            </div>

            <span className="badge bg-light text-dark">
              {permissoesDetalhadas.length} permissao(oes) disponivel(is)
            </span>
          </div>

          <div className="mb-4">
            <label className="form-label">Permissao</label>
            <select
              className="form-select"
              value={form.permissaoId}
              onChange={(event) => {
                const permissao = permissoesDetalhadas.find(
                  (item) => item.id === event.target.value
                );

                if (permissao) {
                  carregarPermissao(permissao);
                  return;
                }

                limparFormulario();
              }}
            >
              <option value="">Selecione uma permissao</option>
              {permissoesDetalhadas.map((permissao) => (
                <option key={permissao.id} value={permissao.id}>
                  {permissao.nome}
                </option>
              ))}
            </select>
          </div>

          {permissaoSelecionada ? (
            <>
              <div className="alert alert-info mb-4">
                <strong>Telas atuais desta permissao:</strong>{' '}
                {permissaoSelecionada.telasLiberadas.length > 0
                  ? permissaoSelecionada.telasLiberadas.join(', ')
                  : 'Nenhuma tela cadastrada'}
              </div>

              {renderSelecaoModo()}

              {form.modo === 'padrao' ? (
                <>
                  <div className="card border-0 bg-light p-3 mb-4">
                    <div className="mb-3">
                      <h2 className="h5 text-primary mb-1">Etapa 2: A quais setores essa permissao pertence?</h2>
                      <p className="text-muted mb-0">
                        Selecione um ou mais setores. Exemplo: Frotas.
                      </p>
                    </div>

                    <div className="row g-3">
                      {loadingCatalogos ? (
                        <p className="text-muted mb-0">Carregando setores...</p>
                      ) : (
                        setoresDisponiveis.map((setor) => (
                          <div className="col-md-4" key={setor}>
                            <div className="form-check border rounded bg-white p-3 h-100">
                              <input
                                className="form-check-input"
                                type="checkbox"
                                id={`setor-padrao-${setor}`}
                                checked={form.setores.some(
                                  (item) => normalizeAccessValue(item) === normalizeAccessValue(setor)
                                )}
                                onChange={() => alternarTexto('setores', setor)}
                              />
                              <label
                                className="form-check-label ms-2"
                                htmlFor={`setor-padrao-${setor}`}
                              >
                                {setor}
                              </label>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="card border-0 bg-light p-3 mb-4">
                    <div className="mb-3">
                      <h2 className="h5 text-primary mb-1">Etapa 3: Selecione o gerenciador do setor</h2>
                      <p className="text-muted mb-0">
                        Escolha quem vai receber esse acesso gerencial. O sistema vai limitar o pre-cadastro de funcionarios ao proprio setor do gerenciador.
                      </p>
                    </div>

                    {gerenciadoresDisponiveis.length === 0 ? (
                      <p className="text-muted mb-0">Nenhum funcionario encontrado para os setores selecionados.</p>
                    ) : (
                      <div className="row g-3">
                        {gerenciadoresDisponiveis.map((funcionario) => (
                          <div className="col-md-6" key={funcionario.id}>
                            <div className="form-check border rounded bg-white p-3 h-100">
                              <input
                                className="form-check-input"
                                type="checkbox"
                                id={`gerenciador-${funcionario.id}`}
                                checked={form.funcionariosIds.includes(funcionario.id)}
                                onChange={() => alternarGerenciador(funcionario.id)}
                              />
                              <label
                                className="form-check-label ms-2 d-flex flex-column"
                                htmlFor={`gerenciador-${funcionario.id}`}
                              >
                                <span>{funcionario.nome}</span>
                                <small className="text-muted">
                                  {funcionario.setor || 'Sem setor'} | {funcionario.funcao || 'Sem funcao'}
                                </small>
                              </label>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {renderTelasArrastaveis()}
                </>
              ) : (
                <>
                  <div className="card border-0 bg-light p-3 mb-4">
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                      <div>
                        <h2 className="h5 text-primary mb-1">Etapa 2: Monte o caminho especifico</h2>
                        <p className="text-muted mb-0">
                          Preencha combinacoes como setor + funcao, setor + cargo ou empresa + funcionario.
                        </p>
                      </div>

                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm"
                        onClick={adicionarRegraEscopo}
                      >
                        Adicionar regra especifica
                      </button>
                    </div>

                    {form.regrasEscopo.length === 0 ? (
                      <p className="text-muted mb-0">
                        Nenhuma regra especifica criada ainda.
                      </p>
                    ) : (
                      <div className="row g-3">
                        {form.regrasEscopo.map((regra, index) => (
                          <div className="col-12" key={`regra-escopo-${index}`}>
                            <div className="border rounded bg-white p-3">
                              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                                <strong>Regra especifica {index + 1}</strong>
                                <button
                                  type="button"
                                  className="btn btn-outline-danger btn-sm"
                                  onClick={() => removerRegraEscopo(index)}
                                >
                                  Remover
                                </button>
                              </div>

                              <div className="row g-3">
                                <div className="col-md-4">
                                  <label className="form-label">Setor</label>
                                  <select
                                    className="form-select"
                                    value={regra.setor || ''}
                                    onChange={(event) =>
                                      atualizarRegraEscopo(index, 'setor', event.target.value)
                                    }
                                    disabled={loadingCatalogos}
                                  >
                                    <option value="">Todos</option>
                                    {setoresDisponiveis.map((setor) => (
                                      <option key={setor} value={setor}>
                                        {setor}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <div className="col-md-4">
                                  <label className="form-label">Funcao</label>
                                  <select
                                    className="form-select"
                                    value={regra.funcao || ''}
                                    onChange={(event) =>
                                      atualizarRegraEscopo(index, 'funcao', event.target.value)
                                    }
                                    disabled={loadingCatalogos}
                                  >
                                    <option value="">Todas</option>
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
                                    value={regra.cargo || ''}
                                    onChange={(event) =>
                                      atualizarRegraEscopo(index, 'cargo', event.target.value)
                                    }
                                    disabled={loadingCatalogos}
                                  >
                                    <option value="">Todos</option>
                                    {cargosDisponiveis.map((cargo) => (
                                      <option key={cargo} value={cargo}>
                                        {cargo}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <div className="col-md-6">
                                  <label className="form-label">Empresa</label>
                                  <select
                                    className="form-select"
                                    value={regra.empresaId || ''}
                                    onChange={(event) =>
                                      atualizarRegraEscopo(index, 'empresaId', event.target.value)
                                    }
                                  >
                                    <option value="">Todas</option>
                                    {empresasDisponiveis.map((empresa) => (
                                      <option key={empresa.id} value={empresa.id}>
                                        {empresa.nome}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <div className="col-md-6">
                                  <label className="form-label">Funcionario especifico</label>
                                  <select
                                    className="form-select"
                                    value={regra.funcionarioId || ''}
                                    onChange={(event) =>
                                      atualizarRegraEscopo(index, 'funcionarioId', event.target.value)
                                    }
                                  >
                                    <option value="">Qualquer funcionario</option>
                                    {funcionariosOrdenados.map((funcionario) => (
                                      <option key={funcionario.id} value={funcionario.id}>
                                        {funcionario.nome}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </div>

                              <div className="alert alert-secondary mt-3 mb-0">
                                <strong>Resumo:</strong> {formatScopeRuleLabel(regra)}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="alert alert-info mb-4">
                    O caminho especifico usa as telas ja configuradas na permissao selecionada. Se quiser mudar as acoes por tela, ajuste a permissao na aba de cadastro.
                  </div>
                </>
              )}

              <div className="d-flex justify-content-end gap-2 mt-4">
                <button type="button" className="btn btn-outline-secondary" onClick={limparFormulario}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={salvarVinculos}
                  disabled={salvando}
                >
                  {salvando ? 'Salvando...' : 'Salvar vinculos'}
                </button>
              </div>
            </>
          ) : (
            <p className="text-muted mb-0">
              Selecione uma permissao acima para iniciar as etapas de vinculacao.
            </p>
          )}
        </div>
      ) : (
        <div className="card p-4 shadow-sm mb-4">
          <h1 className="text-primary mb-1">Vinculo de permissoes</h1>
          <div className="alert alert-info mb-0">
            Acesso em modo visualizador. Voce pode ver a listagem, mas nao pode criar ou alterar registros.
          </div>
        </div>
      )}

      <div className="card p-4 shadow-sm">
        <h2 className="text-primary mb-3">Permissoes e vinculos atuais</h2>

        {permissoesDetalhadas.length === 0 ? (
          <p className="text-muted mb-0">Nenhuma permissao cadastrada ainda.</p>
        ) : (
          <div className="row g-3">
            {permissoesDetalhadas.map((permissao) => {
              const regrasEscopo = normalizeScopeRules(permissao.regrasEscopo);
              const regrasTelas = normalizePermissionRules(
                permissao.regrasTelas,
                permissao.permissoes,
                permissao.rolePadrao,
                screens
              ).filter(
                (regra) =>
                  !PERMISSOES_AUTOMATICAS.includes(
                    regra.permission as (typeof PERMISSOES_AUTOMATICAS)[number]
                  )
              );

              return (
                <div className="col-12" key={permissao.id}>
                  <div className="border rounded p-3 h-100 bg-white">
                    <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                      <div>
                        <h3 className="h5 mb-1">{permissao.nome}</h3>
                        <div className="d-flex gap-2 flex-wrap">
                          <span className="badge bg-light text-dark">
                            {(permissao.funcionariosIds ?? []).length} gerenciador(es)
                          </span>
                          <span className="badge bg-light text-dark">
                            {regrasEscopo.length} regra(s) especifica(s)
                          </span>
                          <span className="badge bg-light text-dark">
                            {regrasTelas.length} tela(s)
                          </span>
                        </div>
                      </div>

                      {canEdit ? (
                        <button
                          type="button"
                          className="btn btn-outline-primary btn-sm"
                          onClick={() => carregarPermissao(permissao)}
                        >
                          Editar vinculos
                        </button>
                      ) : null}
                    </div>

                    <div className="mb-2">
                      <strong>Setores padrao:</strong>{' '}
                      {(permissao.setores ?? []).length > 0
                        ? [...(permissao.setores ?? [])].sort(compararTexto).join(', ')
                        : 'Nenhum setor vinculado'}
                    </div>

                    <div className="mb-2">
                      <strong>Gerenciadores:</strong>{' '}
                      {(permissao.funcionariosNomes ?? []).length > 0
                        ? permissao.funcionariosNomes.join(', ')
                        : 'Nenhum gerenciador selecionado'}
                    </div>

                    <div className="mb-2">
                      <strong>Regras especificas:</strong>{' '}
                      {regrasEscopo.length > 0
                        ? regrasEscopo.map((regra) => formatScopeRuleLabel(regra)).join(' || ')
                        : 'Nenhuma regra especifica cadastrada'}
                    </div>

                    <div className="mb-0">
                      <strong>Telas e acoes:</strong>{' '}
                      {regrasTelas.length > 0
                        ? regrasTelas
                            .map((regra) => {
                              const tela =
                                telasDisponiveis.find((screen) => screen.permission === regra.permission)
                                  ?.label || regra.permission;
                              return `${tela}: ${regra.actions
                                .map((action) => ACTION_LABELS[action])
                                .join(', ')}`;
                            })
                            .join(' | ')
                        : 'Nenhuma tela vinculada'}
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

export default PermissoesVinculosAdmin;
