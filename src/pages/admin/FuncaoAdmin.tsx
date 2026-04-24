import React, { useState } from "react";
import { useFuncoes } from "../../hooks/useFuncao";
import { Funcao } from "../../types/Funcao";
import { useForm } from "react-hook-form";
import Swal from "sweetalert2";

const FuncaoAdmin: React.FC = () => {
    const { funcoes, adicionar, atualizar, remover, loading } = useFuncoes();
    const { register, handleSubmit, reset, setValue } = useForm<Omit<Funcao, "id">>({
        defaultValues: {
            nome: "",
        },
    });
    
    const [editandoId, setEditandoId] = useState<string | null>(null);

    const onSubmit = async (data: Omit<Funcao, "id">) => {
        if (!data.nome.trim()) {
            Swal.fire("Atenção", "Informe o nome da função.", "warning");
            return;
        }

        try {
            if (editandoId) {
                await atualizar(editandoId, data);
                Swal.fire("Sucesso", "Função atualizada com sucesso.", "success");
            } else {
                await adicionar(data);
                Swal.fire("Sucesso", "Função cadastrada com sucesso.", "success");
            }
            reset();
            setEditandoId(null);
        } catch (e) {
            Swal.fire("Erro", "Não foi possível salvar a função.", "error");
        }
    };

    const editar = (funcao: Funcao) => {
        if (!funcao.id) return;
        setEditandoId(funcao.id);
        setValue("nome", funcao.nome);
    };

    const excluir = async (funcao: Funcao) => {
        if (!funcao.id) return;

        const res = await Swal.fire({
            title: "Confirmar exclusão",
            text: `Deseja realmente excluir a função "${funcao.nome}"?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: "Sim",
            cancelButtonText: "Não",
        });

        if (res.isConfirmed) {
            await remover(funcao.id);
        }
    };

    const cancelarEdicao = () => {
        reset();
        setEditandoId(null);
    };

    return (
        <div className="container mt-4 mb-5">
            <div className="card p-4 shadow">
                <h2 className="text-primary mb-3">Funções</h2>

                <form onSubmit={handleSubmit(onSubmit)} className="mb-4">
                    <div className="mb-3">
                        <label className="form-label fw-bold">Nome da função</label>
                        <input
                            {...register("nome", { required: true })}
                            className="form-control"
                            placeholder="Ex: Analista de Sistemas"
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
                            {editandoId ? "Atualizar" : "Cadastrar"}
                        </button>
                    </div>
                </form>

                {/* <h4 className="mb-3">Funções cadastradas</h4> */}
                <h2 className="text-primary mb-3">Funções cadastradas</h2>

                {loading && <p>Carregando...</p>}

                {!loading && funcoes.length === 0 && (
                    <p className="text-muted">Nenhuma função cadastrada ainda.</p>
                )}

                {!loading &&
                    funcoes.map((funcao) => (
                        <div
                            key={funcao.id}
                            className="card p-2 mb-2 d-flex flex-row align-items-center justify-content-between"
                        >
                            <div>
                                <strong>{funcao.nome}</strong>
  
                            </div>

                            <div>
                                <button
                                    className="btn btn-sm btn-outline-primary me-2"
                                    onClick={() => editar(funcao)}
                                >
                                    Editar
                                </button>
                                <button
                                    className="btn btn-sm btn-outline-danger"
                                    onClick={() => excluir(funcao)}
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

export default FuncaoAdmin;
