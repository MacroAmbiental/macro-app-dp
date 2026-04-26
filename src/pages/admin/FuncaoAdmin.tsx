import React, { useState } from 'react';
import Swal from 'sweetalert2';
import { useForm } from 'react-hook-form';
import { usePermissionMode } from '../../hooks/usePermissionMode';
import { useCargo } from '../../hooks/useCargo';
import { useFuncoes } from '../../hooks/useFuncao';
import { Cargo } from '../../types/Cargo';
import { Funcao } from '../../types/Funcao';

const compararTexto = (valorA: string, valorB: string) =>
  valorA.localeCompare(valorB, 'pt-BR', { sensitivity: 'base' });

type CadastroBasico = Funcao | Cargo;

interface CadastroSectionProps {
  titulo: string;
  subtitulo: string;
  singular: string;
  placeholder: string;
  itens: CadastroBasico[];
  loading: boolean;
  canEdit: boolean;
  onAdicionar: (data: { nome: string }) => Promise<void>;
  onAtualizar: (id: string, data: { nome: string }) => Promise<void>;
  onRemover: (id: string) => Promise<void>;
}

const CadastroSection: React.FC<CadastroSectionProps> = ({
  titulo,
  subtitulo,
  singular,
  placeholder,
  itens,
  loading,
  canEdit,
  onAdicionar,
  onAtualizar,
  onRemover,
}) => {
  const { register, handleSubmit, reset, setValue } = useForm<{ nome: string }>({
    defaultValues: { nome: '' },
  });
  const [editandoId, setEditandoId] = useState<string | null>(null);

  const onSubmit = async (data: { nome: string }) => {
    if (!canEdit) return;
    const nome = data.nome.replace(/\s+/g, ' ').trim();

    if (!nome) {
      Swal.fire('Atencao', `Informe o nome do ${singular}.`, 'warning');
      return;
    }

    try {
      if (editandoId) {
        await onAtualizar(editandoId, { nome });
        Swal.fire('Sucesso', `${titulo.slice(0, -1)} atualizado com sucesso.`, 'success');
      } else {
        await onAdicionar({ nome });
        Swal.fire('Sucesso', `${titulo.slice(0, -1)} cadastrado com sucesso.`, 'success');
      }

      reset();
      setEditandoId(null);
    } catch {
      Swal.fire('Erro', `Nao foi possivel salvar ${singular}.`, 'error');
    }
  };

  const editar = (item: CadastroBasico) => {
    if (!canEdit) return;
    if (!item.id) return;
    setEditandoId(item.id);
    setValue('nome', item.nome);
  };

  const excluir = async (item: CadastroBasico) => {
    if (!canEdit) return;
    if (!item.id) return;

    const res = await Swal.fire({
      title: 'Confirmar exclusao',
      text: `Deseja realmente excluir ${singular} "${item.nome}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sim',
      cancelButtonText: 'Nao',
    });

    if (!res.isConfirmed) return;

    await onRemover(item.id);
    if (editandoId === item.id) {
      reset();
      setEditandoId(null);
    }
    Swal.fire('Sucesso', `${titulo.slice(0, -1)} excluido com sucesso.`, 'success');
  };

  const cancelarEdicao = () => {
    reset();
    setEditandoId(null);
  };

  const itensOrdenados = [...itens].sort((a, b) => compararTexto(a.nome, b.nome));

  return (
    <div className="card p-4 shadow-sm h-100">
      <div className="mb-3">
        <h2 className="text-primary mb-1">{titulo}</h2>
        <p className="text-muted mb-0">{subtitulo}</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="mb-4">
        <div className="mb-3">
          <label className="form-label fw-bold">Nome do {singular}</label>
          <input
            {...register('nome', { required: true })}
            className="form-control"
            placeholder={placeholder}
            disabled={!canEdit}
          />
        </div>

        {canEdit ? (
        <div className="d-flex justify-content-end">
          {editandoId ? (
            <button
              type="button"
              className="btn btn-outline-secondary me-2"
              onClick={cancelarEdicao}
            >
              Cancelar
            </button>
          ) : null}
          <button type="submit" className="btn btn-primary">
            {editandoId ? 'Atualizar' : 'Cadastrar'}
          </button>
        </div>
        ) : null}
      </form>

      <h3 className="text-primary mb-3">{titulo} cadastrados</h3>

      {loading ? <p>Carregando...</p> : null}

      {!loading && itensOrdenados.length === 0 ? (
        <p className="text-muted mb-0">Nenhum {singular} cadastrado ainda.</p>
      ) : null}

      {!loading
        ? itensOrdenados.map((item) => (
            <div
              key={item.id}
              className="card p-2 mb-2 d-flex flex-row align-items-center justify-content-between"
            >
              <strong>{item.nome}</strong>

              {canEdit ? (
              <div>
                <button
                  className="btn btn-sm btn-outline-primary me-2"
                  onClick={() => editar(item)}
                >
                  Editar
                </button>
                <button
                  className="btn btn-sm btn-outline-danger"
                  onClick={() => void excluir(item)}
                >
                  Excluir
                </button>
              </div>
              ) : null}
            </div>
          ))
        : null}
    </div>
  );
};

const FuncaoAdmin: React.FC = () => {
  const { canEdit, isViewOnly } = usePermissionMode('funcoes');
  const {
    funcoes,
    adicionar: adicionarFuncao,
    atualizar: atualizarFuncao,
    remover: removerFuncao,
    loading: loadingFuncoes,
  } = useFuncoes();
  const {
    cargos,
    adicionar: adicionarCargo,
    atualizar: atualizarCargo,
    remover: removerCargo,
    loading: loadingCargos,
  } = useCargo();

  return (
    <div className="container mt-4 mb-5">
      <div className="mb-4">
        <h1 className="text-primary mb-1">Funcoes e cargos</h1>
        <p className="text-muted mb-0">
          Cadastre os tipos de funcao e os cargos usados no cadastro de funcionarios e
          nas permissoes de acesso.
        </p>
        {isViewOnly ? (
          <div className="alert alert-info mt-3 mb-0">
            Acesso em modo visualizador. Voce pode ver a listagem, mas nao pode criar ou alterar registros.
          </div>
        ) : null}
      </div>

      <div className="row g-4">
        <div className="col-lg-6">
          <CadastroSection
            titulo="Funcoes"
            subtitulo="As funcoes podem ser vinculadas no cadastro de funcionarios e nas permissoes."
            singular="funcao"
            placeholder="Ex: Departamento pessoal"
            itens={funcoes}
            loading={loadingFuncoes}
            canEdit={canEdit}
            onAdicionar={adicionarFuncao}
            onAtualizar={atualizarFuncao}
            onRemover={removerFuncao}
          />
        </div>

        <div className="col-lg-6">
          <CadastroSection
            titulo="Cargos"
            subtitulo="Os cargos ficam gravados no Firebase e podem ser usados no cadastro de funcionarios e nas permissoes."
            singular="cargo"
            placeholder="Ex: Supervisor de frota"
            itens={cargos}
            loading={loadingCargos}
            canEdit={canEdit}
            onAdicionar={adicionarCargo}
            onAtualizar={atualizarCargo}
            onRemover={removerCargo}
          />
        </div>
      </div>
    </div>
  );
};

export default FuncaoAdmin;
