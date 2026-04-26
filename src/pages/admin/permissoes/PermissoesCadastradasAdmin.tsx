import React, { useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import Swal from 'sweetalert2';
import { AppPermission, resolvePermissionPresetPermissions } from '../../../config/accessControl';
import { firestoreCollections } from '../../../config/firestoreCollections';
import { db } from '../../../firebaseConfig';
import { usePermissionMode } from '../../../hooks/usePermissionMode';
import {
  compararTexto,
  inferirRolePadrao,
  usePermissoesAcessoData,
} from '../../../hooks/usePermissoesAcessoData';
import { PermissaoAcesso } from '../../../types/PermissaoAcesso';

interface PermissaoCadastroForm {
  id?: string | null;
  nome: string;
  permissoes: AppPermission[];
}

const formInicial: PermissaoCadastroForm = {
  nome: '',
  permissoes: [],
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
    normalizarPermissoesEditaveis,
    carregarDados,
  } = usePermissoesAcessoData();
  const [form, setForm] = useState<PermissaoCadastroForm>(formInicial);
  const [salvando, setSalvando] = useState(false);

  const totaisSelecionados = useMemo(
    () => ({
      administrativas: form.permissoes.filter((permission) =>
        telasAdministrativas.some((screen) => screen.permission === permission)
      ).length,
      operacionais: form.permissoes.filter((permission) =>
        telasOperacionais.some((screen) => screen.permission === permission)
      ).length,
    }),
    [form.permissoes, telasAdministrativas, telasOperacionais]
  );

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

  const limparFormulario = () => {
    if (!canEdit) return;
    setForm(formInicial);
  };

  const editarPermissao = (permissao: PermissaoAcesso) => {
    if (!canEdit) return;

    setForm({
      id: permissao.id ?? null,
      nome: permissao.nome,
      permissoes: normalizarPermissoesEditaveis(permissao.permissoes),
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const salvarPermissao = async () => {
    if (!canEdit) return;

    const nome = form.nome.replace(/\s+/g, ' ').trim();
    const permissoesSelecionadas = normalizarPermissoesEditaveis(form.permissoes);

    if (!nome) {
      Swal.fire('Atencao', 'Informe o nome da permissao.', 'warning');
      return;
    }

    if (permissoesSelecionadas.length === 0) {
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
    const rolePadrao =
      permissaoAtual?.rolePadrao ??
      inferirRolePadrao(
        permissoesSelecionadas,
        screens.map((screen) => ({ permission: screen.permission, area: screen.area }))
      );

    const payload: Omit<PermissaoAcesso, 'id'> & { atualizadoEm: Date; criadoEm?: Date } = {
      nome,
      rolePadrao,
      permissoes: resolvePermissionPresetPermissions(
        rolePadrao,
        permissoesSelecionadas,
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
            <h1 className="text-primary mb-1">Permissões cadastradas</h1>
            <p className="text-muted mb-0">
              Cadastre o nome da permissao e selecione quais telas ela libera.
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

        <div className="mb-3">
          <label className="form-label">Nome da permissão</label>
          <input
            className="form-control"
            value={form.nome}
            onChange={(event) =>
              setForm((estadoAtual) => ({ ...estadoAtual, nome: event.target.value }))
            }
            placeholder="Ex: Gestao operacional"
            disabled={!canEdit}
          />
        </div>

        <div className="row g-4">
          <div className="col-lg-6">
            <div className="border rounded p-3 h-100">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h2 className="h6 text-primary mb-0">Telas administrativas</h2>
                <span className="badge bg-light text-dark">
                  {totaisSelecionados.administrativas}
                </span>
              </div>

              {telasAdministrativas
                .sort((a, b) => compararTexto(a.label, b.label))
                .map((screen) => (
                  <div className="form-check mt-2" key={screen.permission}>
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id={`cadastro-${screen.permission}`}
                      checked={form.permissoes.includes(screen.permission)}
                      onChange={() => alternarPermissao(screen.permission)}
                      disabled={!canEdit}
                    />
                    <label className="form-check-label" htmlFor={`cadastro-${screen.permission}`}>
                      {screen.label}
                    </label>
                  </div>
                ))}
            </div>
          </div>

          <div className="col-lg-6">
            <div className="border rounded p-3 h-100">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h2 className="h6 text-primary mb-0">Telas operacionais</h2>
                <span className="badge bg-light text-dark">
                  {totaisSelecionados.operacionais}
                </span>
              </div>

              {telasOperacionais
                .sort((a, b) => compararTexto(a.label, b.label))
                .map((screen) => (
                  <div className="form-check mt-2" key={screen.permission}>
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id={`cadastro-${screen.permission}`}
                      checked={form.permissoes.includes(screen.permission)}
                      onChange={() => alternarPermissao(screen.permission)}
                      disabled={!canEdit}
                    />
                    <label className="form-check-label" htmlFor={`cadastro-${screen.permission}`}>
                      {screen.label}
                    </label>
                  </div>
                ))}
            </div>
          </div>
        </div>

        <div className="alert alert-info mt-4 mb-0">
          As telas iniciais obrigatorias do sistema sao vinculadas automaticamente conforme
          o conjunto de telas selecionado.
        </div>

        {canEdit ? (
          <div className="d-flex justify-content-end gap-2 mt-4">
            {form.id ? (
              <button type="button" className="btn btn-outline-secondary" onClick={limparFormulario}>
                Cancelar edição
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-primary"
              onClick={salvarPermissao}
              disabled={salvando}
            >
              {salvando ? 'Salvando...' : form.id ? 'Salvar alterações' : 'Criar permissão'}
            </button>
          </div>
        ) : null}
      </div>

      <div className="card p-4 shadow-sm">
        <h2 className="text-primary mb-3">Lista de permissões</h2>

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
                          {permissao.telasLiberadas.length} tela(s)
                        </span>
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

                  <div className="mb-0">
                    <strong>Telas:</strong>{' '}
                    {permissao.telasLiberadas.length > 0
                      ? permissao.telasLiberadas.join(', ')
                      : 'Nenhuma tela vinculada'}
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

export default PermissoesCadastradasAdmin;
