import React, { useMemo, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import Swal from 'sweetalert2';
import { firestoreCollections } from '../../../config/firestoreCollections';
import { db } from '../../../firebaseConfig';
import { usePermissionMode } from '../../../hooks/usePermissionMode';
import {
  compararTexto,
  usePermissoesAcessoData,
} from '../../../hooks/usePermissoesAcessoData';
import { PermissaoAcesso } from '../../../types/PermissaoAcesso';
import { normalizeAccessValue } from '../../../utils/accessProfiles';

interface VinculoForm {
  permissaoId: string;
  setores: string[];
  funcoes: string[];
  cargos: string[];
  empresasIds: string[];
}

const formInicial: VinculoForm = {
  permissaoId: '',
  setores: [],
  funcoes: [],
  cargos: [],
  empresasIds: [],
};

const PermissoesVinculosAdmin: React.FC = () => {
  const { canEdit, isViewOnly } = usePermissionMode('permissoes');
  const {
    carregando,
    loadingCatalogos,
    permissoesDetalhadas,
    setoresDisponiveis,
    funcoesDisponiveis,
    cargosDisponiveis,
    empresasDisponiveis,
    carregarDados,
  } = usePermissoesAcessoData();
  const [form, setForm] = useState<VinculoForm>(formInicial);
  const [salvando, setSalvando] = useState(false);

  const permissaoSelecionada = useMemo(
    () => permissoesDetalhadas.find((permissao) => permissao.id === form.permissaoId) ?? null,
    [form.permissaoId, permissoesDetalhadas]
  );

  const carregarPermissao = (permissao: PermissaoAcesso) => {
    if (!canEdit) return;

    setForm({
      permissaoId: permissao.id || '',
      setores: [...(permissao.setores ?? [])].sort(compararTexto),
      funcoes: [...(permissao.funcoes ?? [])].sort(compararTexto),
      cargos: [...(permissao.cargos ?? [])].sort(compararTexto),
      empresasIds: [...(permissao.empresasIds ?? [])],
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

  const salvarVinculos = async () => {
    if (!canEdit) return;

    if (!permissaoSelecionada?.id) {
      Swal.fire('Atencao', 'Selecione uma permissao para vincular.', 'warning');
      return;
    }

    const empresasNomes = empresasDisponiveis
      .filter((empresa) => form.empresasIds.includes(empresa.id))
      .map((empresa) => empresa.nome)
      .sort(compararTexto);

    try {
      setSalvando(true);

      await updateDoc(doc(db, firestoreCollections.permissoesAcesso, permissaoSelecionada.id), {
        setores: [...form.setores].sort(compararTexto),
        funcoes: [...form.funcoes].sort(compararTexto),
        cargos: [...form.cargos].sort(compararTexto),
        empresasIds: [...form.empresasIds],
        empresasNomes,
        atualizadoEm: new Date(),
      });

      Swal.fire('Sucesso', 'Vinculos da permissao atualizados.', 'success');
      await carregarDados();
    } catch (error: any) {
      Swal.fire('Erro', error.message || 'Nao foi possivel salvar os vinculos.', 'error');
    } finally {
      setSalvando(false);
    }
  };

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
              <h1 className="text-primary mb-1">Vínculo de permissões</h1>
              <p className="text-muted mb-0">
                Vincule as permissoes cadastradas por setor, funcao, cargo e empresa.
              </p>
            </div>

            <span className="badge bg-light text-dark">
              {permissoesDetalhadas.length} permissao(oes) disponivel(is)
            </span>
          </div>

          <div className="mb-4">
            <label className="form-label">Permissão</label>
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
              <option value="">Selecione uma permissão</option>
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
                <strong>Telas desta permissão:</strong>{' '}
                {permissaoSelecionada.telasLiberadas.length > 0
                  ? permissaoSelecionada.telasLiberadas.join(', ')
                  : 'Nenhuma tela cadastrada'}
              </div>

              <div className="row g-4">
                {[
                  { titulo: 'Vincular por setor', campo: 'setores' as const, itens: setoresDisponiveis, loadingTexto: 'Carregando setores...', vazioTexto: 'Nenhum setor disponivel.' },
                  { titulo: 'Vincular por funcao', campo: 'funcoes' as const, itens: funcoesDisponiveis, loadingTexto: 'Carregando funcoes...', vazioTexto: 'Nenhuma funcao disponivel.' },
                  { titulo: 'Vincular por cargo', campo: 'cargos' as const, itens: cargosDisponiveis, loadingTexto: 'Carregando cargos...', vazioTexto: 'Nenhum cargo disponivel.' },
                ].map((grupo) => (
                  <div className="col-lg-6" key={grupo.campo}>
                    <div className="border rounded p-3 h-100">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <h2 className="h6 text-primary mb-0">{grupo.titulo}</h2>
                        <span className="badge bg-light text-dark">
                          {form[grupo.campo].length} selecionado(s)
                        </span>
                      </div>

                      <div style={{ maxHeight: 240, overflowY: 'auto' }}>
                        {loadingCatalogos ? (
                          <p className="text-muted mb-0">{grupo.loadingTexto}</p>
                        ) : grupo.itens.length === 0 ? (
                          <p className="text-muted mb-0">{grupo.vazioTexto}</p>
                        ) : (
                          grupo.itens.map((item) => (
                            <div className="form-check mt-2" key={item}>
                              <input
                                className="form-check-input"
                                type="checkbox"
                                id={`${grupo.campo}-${item}`}
                                checked={form[grupo.campo].some(
                                  (valor) =>
                                    normalizeAccessValue(valor) === normalizeAccessValue(item)
                                )}
                                onChange={() => alternarTexto(grupo.campo, item)}
                              />
                              <label className="form-check-label" htmlFor={`${grupo.campo}-${item}`}>
                                {item}
                              </label>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                <div className="col-lg-6">
                  <div className="border rounded p-3 h-100">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <h2 className="h6 text-primary mb-0">Vincular por empresa</h2>
                      <span className="badge bg-light text-dark">
                        {form.empresasIds.length} selecionado(s)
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
                              onChange={() => alternarEmpresa(empresa.id)}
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
              </div>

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
                  {salvando ? 'Salvando...' : 'Salvar vínculos'}
                </button>
              </div>
            </>
          ) : (
            <p className="text-muted mb-0">
              Selecione uma permissao acima para editar seus vinculos.
            </p>
          )}
        </div>
      ) : (
        <div className="card p-4 shadow-sm mb-4">
          <h1 className="text-primary mb-1">Vínculo de permissões</h1>
          <div className="alert alert-info mb-0">
            Acesso em modo visualizador. Voce pode ver a listagem, mas nao pode criar ou alterar registros.
          </div>
        </div>
      )}

      <div className="card p-4 shadow-sm">
        <h2 className="text-primary mb-3">Permissões e vínculos atuais</h2>

        {permissoesDetalhadas.length === 0 ? (
          <p className="text-muted mb-0">Nenhuma permissao cadastrada ainda.</p>
        ) : (
          <div className="row g-3">
            {permissoesDetalhadas.map((permissao) => (
              <div className="col-12" key={permissao.id}>
                <div className="border rounded p-3 h-100 bg-white">
                  <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                    <div>
                      <h3 className="h5 mb-1">{permissao.nome}</h3>
                      <div className="d-flex gap-2 flex-wrap">
                        <span className="badge bg-light text-dark">
                          {(permissao.setores ?? []).length} setor(es)
                        </span>
                        <span className="badge bg-light text-dark">
                          {(permissao.funcoes ?? []).length} funcao(oes)
                        </span>
                        <span className="badge bg-light text-dark">
                          {(permissao.cargos ?? []).length} cargo(s)
                        </span>
                        <span className="badge bg-light text-dark">
                          {(permissao.empresasIds ?? []).length} empresa(s)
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
                    <strong>Setores:</strong>{' '}
                    {(permissao.setores ?? []).length > 0
                      ? [...(permissao.setores ?? [])].sort(compararTexto).join(', ')
                      : 'Nenhum setor vinculado'}
                  </div>

                  <div className="mb-2">
                    <strong>Funcoes:</strong>{' '}
                    {(permissao.funcoes ?? []).length > 0
                      ? [...(permissao.funcoes ?? [])].sort(compararTexto).join(', ')
                      : 'Nenhuma funcao vinculada'}
                  </div>

                  <div className="mb-2">
                    <strong>Cargos:</strong>{' '}
                    {(permissao.cargos ?? []).length > 0
                      ? [...(permissao.cargos ?? [])].sort(compararTexto).join(', ')
                      : 'Nenhum cargo vinculado'}
                  </div>

                  <div className="mb-0">
                    <strong>Empresas:</strong>{' '}
                    {permissao.empresasNomes.length > 0
                      ? permissao.empresasNomes.join(', ')
                      : 'Nenhuma empresa vinculada'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PermissoesVinculosAdmin;
