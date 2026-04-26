import React, { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { collection, getDocs } from 'firebase/firestore';
import Swal from 'sweetalert2';
import { firestoreCollections } from '../../config/firestoreCollections';
import { db } from '../../firebaseConfig';
import { usePermissionMode } from '../../hooks/usePermissionMode';
import { useSetores } from '../../hooks/useSetores';
import { Setor } from '../../types/Setor';

interface FuncionarioSetor {
  id: string;
  nome: string;
  email?: string;
  cargo?: string | null;
  funcao?: string | null;
  setor?: string | null;
  empresaNome?: string | null;
  ativo?: boolean;
}

const normalizarNomeSetor = (valor?: string | null) =>
  (valor || '').replace(/\s+/g, ' ').trim();

const normalizarComparacao = (valor?: string | null) =>
  normalizarNomeSetor(valor)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const compararTexto = (valorA: string, valorB: string) =>
  valorA.localeCompare(valorB, 'pt-BR', { sensitivity: 'base' });

const HIERARQUIA_TERMOS: Array<{ peso: number; termos: string[] }> = [
  { peso: 1000, termos: ['presidente', 'ceo', 'diretor', 'diretora', 'socio', 'socia'] },
  { peso: 900, termos: ['superintendente', 'head'] },
  { peso: 800, termos: ['gerente', 'manager'] },
  { peso: 700, termos: ['coordenador', 'coordenadora'] },
  { peso: 600, termos: ['supervisor', 'supervisora', 'lider', 'encarregado'] },
  { peso: 500, termos: ['especialista', 'consultor', 'consultora', 'analista'] },
  { peso: 400, termos: ['assistente', 'auxiliar', 'administrativo'] },
  { peso: 300, termos: ['tecnico', 'tecnica'] },
  { peso: 200, termos: ['operador', 'operadora', 'motorista'] },
  { peso: 100, termos: ['aprendiz', 'estagiario', 'estagiaria', 'trainee'] },
];

const obterPesoHierarquico = (valor?: string | null) => {
  const valorNormalizado = normalizarComparacao(valor);

  if (!valorNormalizado) return 0;

  const itemEncontrado = HIERARQUIA_TERMOS.find(({ termos }) =>
    termos.some((termo) => valorNormalizado.includes(termo))
  );

  return itemEncontrado?.peso ?? 1;
};

const compararFuncionariosHierarquia = (
  funcionarioA: FuncionarioSetor,
  funcionarioB: FuncionarioSetor
) => {
  if (!!funcionarioA.ativo !== !!funcionarioB.ativo) {
    return funcionarioA.ativo === false ? 1 : -1;
  }

  const pesoCargoA = obterPesoHierarquico(funcionarioA.cargo);
  const pesoCargoB = obterPesoHierarquico(funcionarioB.cargo);

  if (pesoCargoA !== pesoCargoB) {
    return pesoCargoB - pesoCargoA;
  }

  const pesoFuncaoA = obterPesoHierarquico(funcionarioA.funcao);
  const pesoFuncaoB = obterPesoHierarquico(funcionarioB.funcao);

  if (pesoFuncaoA !== pesoFuncaoB) {
    return pesoFuncaoB - pesoFuncaoA;
  }

  const cargoComparado = compararTexto(
    normalizarNomeSetor(funcionarioA.cargo) || 'Sem cargo',
    normalizarNomeSetor(funcionarioB.cargo) || 'Sem cargo'
  );

  if (cargoComparado !== 0) return cargoComparado;

  const funcaoComparada = compararTexto(
    normalizarNomeSetor(funcionarioA.funcao) || 'Sem funcao',
    normalizarNomeSetor(funcionarioB.funcao) || 'Sem funcao'
  );

  if (funcaoComparada !== 0) return funcaoComparada;

  return compararTexto(funcionarioA.nome, funcionarioB.nome);
};

const SetoresAdmin: React.FC = () => {
  const { canEdit, isViewOnly } = usePermissionMode('setores');
  const { setores, adicionar, atualizar, remover, loading } = useSetores();
  const { register, handleSubmit, reset, setValue } = useForm<Omit<Setor, 'id'>>({
    defaultValues: {
      nome: '',
    },
  });
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [funcionarios, setFuncionarios] = useState<FuncionarioSetor[]>([]);
  const [loadingFuncionarios, setLoadingFuncionarios] = useState(false);

  const carregarFuncionarios = async () => {
    setLoadingFuncionarios(true);

    try {
      const snapshot = await getDocs(collection(db, firestoreCollections.funcionarios));
      const lista = snapshot.docs.map((registro) => ({
        id: registro.id,
        ...(registro.data() as Omit<FuncionarioSetor, 'id'>),
      }));

      setFuncionarios(lista);
    } finally {
      setLoadingFuncionarios(false);
    }
  };

  useEffect(() => {
    void carregarFuncionarios();
  }, []);

  const onSubmit = async (data: Omit<Setor, 'id'>) => {
    if (!canEdit) return;
    const nome = normalizarNomeSetor(data.nome);

    if (!nome) {
      Swal.fire('Atencao', 'Informe o nome do setor.', 'warning');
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
      Swal.fire('Erro', 'Nao foi possivel salvar o setor.', 'error');
    }
  };

  const editar = (setor: Setor) => {
    if (!canEdit) return;
    if (!setor.id) return;

    setEditandoId(setor.id);
    setValue('nome', setor.nome);
  };

  const excluir = async (setor: Setor) => {
    if (!canEdit) return;
    if (!setor.id) return;

    const resposta = await Swal.fire({
      title: 'Confirmar exclusao',
      text: `Deseja realmente excluir o setor "${setor.nome}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sim',
      cancelButtonText: 'Nao',
    });

    if (!resposta.isConfirmed) return;

    await remover(setor.id);
  };

  const cancelarEdicao = () => {
    reset();
    setEditandoId(null);
  };

  const setoresOrdenados = useMemo(
    () => [...setores].sort((a, b) => compararTexto(a.nome, b.nome)),
    [setores]
  );

  const setoresComFuncionarios = useMemo(() => {
    const setoresMap = new Map<string, { nome: string; funcionarios: FuncionarioSetor[] }>();

    setores.forEach((setor) => {
      const nome = normalizarNomeSetor(setor.nome);

      if (!nome) return;

      setoresMap.set(normalizarComparacao(nome), {
        nome,
        funcionarios: [],
      });
    });

    funcionarios.forEach((funcionario) => {
      const nomeSetor = normalizarNomeSetor(funcionario.setor);

      if (!nomeSetor) return;

      const chave = normalizarComparacao(nomeSetor);
      const setorAtual = setoresMap.get(chave);

      if (setorAtual) {
        setorAtual.funcionarios.push(funcionario);
        return;
      }

      setoresMap.set(chave, {
        nome: nomeSetor,
        funcionarios: [funcionario],
      });
    });

    return Array.from(setoresMap.values())
      .sort((a, b) => compararTexto(a.nome, b.nome))
      .map((setor) => ({
        ...setor,
        funcionarios: [...setor.funcionarios].sort(compararFuncionariosHierarquia),
      }));
  }, [funcionarios, setores]);

  return (
    <div className="container mt-4 mb-5">
      <div className="card p-4 shadow-sm mb-4">
        <h2 className="text-primary mb-3">Setores</h2>

        {isViewOnly ? (
          <div className="alert alert-info">
            Acesso em modo visualizador. Voce pode ver a listagem, mas nao pode criar ou alterar registros.
          </div>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} className="mb-4">
          <div className="mb-3">
            <label className="form-label fw-bold">Nome do setor</label>
            <input
              {...register('nome', { required: true })}
              className="form-control"
              placeholder="Ex.: RH, DP, Administrativo"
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

        <h2 className="text-primary mb-3">Setores cadastrados</h2>

        {loading ? <p>Carregando...</p> : null}

        {!loading && setoresOrdenados.length === 0 ? (
          <p className="text-muted mb-0">Nenhum setor cadastrado ainda.</p>
        ) : null}

        {!loading
          ? setoresOrdenados.map((setor) => (
              <div
                key={setor.id}
                className="card p-2 mb-2 d-flex flex-row align-items-center justify-content-between"
              >
                <div>
                  <strong>{setor.nome}</strong>
                </div>

                {canEdit ? (
                <div>
                  <button
                    className="btn btn-sm btn-outline-primary me-2"
                    onClick={() => editar(setor)}
                  >
                    Editar
                  </button>
                  <button
                    className="btn btn-sm btn-outline-danger"
                    onClick={() => void excluir(setor)}
                  >
                    Excluir
                  </button>
                </div>
                ) : null}
              </div>
            ))
          : null}
      </div>

      <div className="card p-4 shadow-sm">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div>
            <h2 className="text-primary mb-1">Funcionarios por setor</h2>
            <p className="text-muted mb-0">
              A lista abaixo mostra os funcionarios agrupados por setor e ordenados por
              hierarquia de cargo e funcao.
            </p>
          </div>

          <span className="badge bg-light text-dark">
            {funcionarios.filter((funcionario) => normalizarNomeSetor(funcionario.setor)).length}{' '}
            funcionario(s) vinculados
          </span>
        </div>

        {loadingFuncionarios ? <p>Carregando funcionarios...</p> : null}

        {!loadingFuncionarios && setoresComFuncionarios.length === 0 ? (
          <p className="text-muted mb-0">Nenhum funcionario vinculado a setores ainda.</p>
        ) : null}

        {!loadingFuncionarios && setoresComFuncionarios.length > 0 ? (
          <div className="row g-3">
            {setoresComFuncionarios.map((setor) => (
              <div className="col-12" key={setor.nome}>
                <div className="border rounded p-3 h-100 bg-white">
                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                    <h3 className="h5 text-primary mb-0">{setor.nome}</h3>
                    <span className="badge bg-light text-dark">
                      {setor.funcionarios.length} funcionario(s)
                    </span>
                  </div>

                  {setor.funcionarios.length === 0 ? (
                    <p className="text-muted mb-0">Nenhum funcionario vinculado a este setor.</p>
                  ) : (
                    <div className="row g-2">
                      {setor.funcionarios.map((funcionario, index) => (
                        <div className="col-12" key={funcionario.id}>
                          <div className="border rounded p-3">
                            <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
                              <div>
                                <div className="fw-bold">
                                  {index + 1}. {funcionario.nome}
                                  {funcionario.ativo === false ? ' (inativo)' : ''}
                                </div>
                                <div className="text-muted small">
                                  {funcionario.email || 'Sem e-mail'}
                                </div>
                              </div>

                              <div className="d-flex gap-2 flex-wrap">
                                <span className="badge bg-light text-dark">
                                  Cargo: {funcionario.cargo || 'Sem cargo'}
                                </span>
                                <span className="badge bg-light text-dark">
                                  Funcao: {funcionario.funcao || 'Sem funcao'}
                                </span>
                                <span className="badge bg-light text-dark">
                                  Empresa: {funcionario.empresaNome || 'Sem empresa'}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default SetoresAdmin;
