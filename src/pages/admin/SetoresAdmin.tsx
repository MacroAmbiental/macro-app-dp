import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import Swal from 'sweetalert2';
import { useSetores } from '../../hooks/useSetores';
import { Setor } from '../../types/Setor';

const normalizarNomeSetor = (valor?: string | null) =>
  (valor || '').replace(/\s+/g, ' ').trim();

const SetoresAdmin: React.FC = () => {
  const { setores, adicionar, atualizar, remover, loading } = useSetores();
  const { register, handleSubmit, reset, setValue } = useForm<Omit<Setor, 'id'>>({
    defaultValues: {
      nome: '',
    },
  });
  const [editandoId, setEditandoId] = useState<string | null>(null);

  const onSubmit = async (data: Omit<Setor, 'id'>) => {
    const nome = normalizarNomeSetor(data.nome);

    if (!nome) {
      Swal.fire('Atenção', 'Informe o nome do setor.', 'warning');
      return;
    }

    try {
      if (editandoId) {
        await atualizar(editandoId, { nome });
        Swal.fire('Sucesso', 'Setor atualizado com sucesso.', 'success');
      } else {
        await adicionar({ nome });
        Swal.fire('Sucesso', 'Setor cadastrado com sucesso.', 'success');
      }

      reset();
      setEditandoId(null);
    } catch {
      Swal.fire('Erro', 'Não foi possível salvar o setor.', 'error');
    }
  };

  const editar = (setor: Setor) => {
    if (!setor.id) return;

    setEditandoId(setor.id);
    setValue('nome', setor.nome);
  };

  const excluir = async (setor: Setor) => {
    if (!setor.id) return;

    const resposta = await Swal.fire({
      title: 'Confirmar exclusão',
      text: `Deseja realmente excluir o setor "${setor.nome}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sim',
      cancelButtonText: 'Não',
    });

    if (resposta.isConfirmed) {
      await remover(setor.id);
    }
  };

  const cancelarEdicao = () => {
    reset();
    setEditandoId(null);
  };

  const setoresOrdenados = [...setores].sort((a, b) =>
    a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' })
  );

  return (
    <div className="container mt-4 mb-5">
      <div className="card p-4 shadow">
        <h2 className="text-primary mb-3">Setores</h2>

        <form onSubmit={handleSubmit(onSubmit)} className="mb-4">
          <div className="mb-3">
            <label className="form-label fw-bold">Nome do setor</label>
            <input
              {...register('nome', { required: true })}
              className="form-control"
              placeholder="Ex.: RH, DP, Administrativo"
            />
          </div>

          <div className="d-flex justify-content-end">
            {editandoId && (
              <button
                type="button"
                className="btn btn-outline-secondary me-2"
                onClick={cancelarEdicao}
              >
                Cancelar
              </button>
            )}
            <button type="submit" className="btn btn-primary">
              {editandoId ? 'Atualizar' : 'Cadastrar'}
            </button>
          </div>
        </form>

        <h2 className="text-primary mb-3">Setores cadastrados</h2>

        {loading && <p>Carregando...</p>}

        {!loading && setoresOrdenados.length === 0 && (
          <p className="text-muted">Nenhum setor cadastrado ainda.</p>
        )}

        {!loading &&
          setoresOrdenados.map((setor) => (
            <div
              key={setor.id}
              className="card p-2 mb-2 d-flex flex-row align-items-center justify-content-between"
            >
              <div>
                <strong>{setor.nome}</strong>
              </div>

              <div>
                <button
                  className="btn btn-sm btn-outline-primary me-2"
                  onClick={() => editar(setor)}
                >
                  Editar
                </button>
                <button
                  className="btn btn-sm btn-outline-danger"
                  onClick={() => excluir(setor)}
                >
                  Excluir
                </button>
              </div>
            </div>
          ))}
      </div>
    </div>
  );
};

export default SetoresAdmin;
