import React, { useEffect, useMemo, useState } from 'react';
import { collection, doc, getDocs, updateDoc } from 'firebase/firestore';
import Swal from 'sweetalert2';
import { firestoreCollections } from '../../config/firestoreCollections';
import { useUser } from '../../contexts/UserContext';
import { usePermissionMode } from '../../hooks/usePermissionMode';
import { db } from '../../firebaseConfig';
import { RequisicaoFuncionario } from '../../types/RequisicaoFuncionario';

interface FuncionarioResumo {
  id: string;
  nome: string;
  ativo?: boolean;
  cadastroStatus?: string;
  setor?: string | null;
  empresaNome?: string | null;
  criarUsuario?: boolean;
  usuarioEmail?: string | null;
}

const compararTexto = (valorA: string, valorB: string) =>
  valorA.localeCompare(valorB, 'pt-BR', { sensitivity: 'base' });

const RequisicoesFuncionariosAdmin: React.FC = () => {
  const { canUpdate, isViewOnly } = usePermissionMode('requisicoes_funcionarios');
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [requisicoes, setRequisicoes] = useState<RequisicaoFuncionario[]>([]);
  const [funcionariosMap, setFuncionariosMap] = useState<Map<string, FuncionarioResumo>>(new Map());

  const carregarDados = async () => {
    setLoading(true);

    try {
      const [requisicoesSnapshot, funcionariosSnapshot] = await Promise.all([
        getDocs(collection(db, firestoreCollections.requisicoesFuncionarios)),
        getDocs(collection(db, firestoreCollections.funcionarios)),
      ]);

      const requisicoesCarregadas = requisicoesSnapshot.docs
        .map((registro) => ({
          id: registro.id,
          ...(registro.data() as Omit<RequisicaoFuncionario, 'id'>),
        }))
        .sort((a, b) =>
          compararTexto(
            a.dadosFuncionario?.nome || '',
            b.dadosFuncionario?.nome || ''
          )
        );

      const mapaFuncionarios = new Map<string, FuncionarioResumo>();
      funcionariosSnapshot.docs.forEach((registro) => {
        mapaFuncionarios.set(registro.id, {
          id: registro.id,
          ...(registro.data() as Omit<FuncionarioResumo, 'id'>),
        });
      });

      setRequisicoes(requisicoesCarregadas);
      setFuncionariosMap(mapaFuncionarios);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void carregarDados();
  }, []);

  const pendentes = useMemo(
    () => requisicoes.filter((requisicao) => requisicao.status === 'pendente'),
    [requisicoes]
  );

  const atualizarRequisicao = async (
    requisicao: RequisicaoFuncionario,
    status: 'aprovada' | 'rejeitada'
  ) => {
    if (!canUpdate || !requisicao.id) return;

    const funcionario = funcionariosMap.get(requisicao.funcionarioId);
    const titulo =
      status === 'aprovada'
        ? 'Aprovar cadastro de funcionario?'
        : 'Rejeitar cadastro de funcionario?';

    const confirmacao = await Swal.fire({
      title: titulo,
      text:
        status === 'aprovada'
          ? 'O funcionario sera liberado para uso conforme as permissoes configuradas.'
          : 'O cadastro ficara reprovado e o acesso seguira bloqueado.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: status === 'aprovada' ? 'Aprovar' : 'Rejeitar',
      cancelButtonText: 'Cancelar',
    });

    if (!confirmacao.isConfirmed) return;

    try {
      setLoading(true);

      await updateDoc(doc(db, firestoreCollections.requisicoesFuncionarios, requisicao.id), {
        status,
        aprovadoEm: new Date(),
        aprovadoPorUid: user?.uid || null,
        aprovadoPorNome: user?.displayName || user?.email || null,
      });

      await updateDoc(doc(db, firestoreCollections.funcionarios, requisicao.funcionarioId), {
        ativo: status === 'aprovada',
        cadastroStatus: status === 'aprovada' ? 'aprovado' : 'rejeitado',
        aprovadoPorUid: user?.uid || null,
        aprovadoPorNome: user?.displayName || user?.email || null,
      });

      Swal.fire(
        'Sucesso',
        status === 'aprovada'
          ? `${funcionario?.nome || 'Funcionario'} aprovado com sucesso.`
          : `${funcionario?.nome || 'Funcionario'} rejeitado com sucesso.`,
        'success'
      );

      await carregarDados();
    } catch (error: any) {
      Swal.fire(
        'Erro',
        error.message || 'Nao foi possivel atualizar a requisicao.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mt-4 mb-5">
      <div className="card p-4 shadow-sm mb-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div>
            <h1 className="text-primary mb-1">Requisicoes de funcionarios</h1>
            <p className="text-muted mb-0">
              O DP valida aqui os cadastros enviados por outros setores antes de liberar o acesso.
            </p>
          </div>

          <span className="badge bg-light text-dark">
            {pendentes.length} pendente(s)
          </span>
        </div>

        {isViewOnly ? (
          <div className="alert alert-info mt-3 mb-0">
            Acesso em modo visualizador. Voce pode consultar a fila, mas nao pode aprovar ou rejeitar.
          </div>
        ) : null}
      </div>

      <div className="card p-4 shadow-sm">
        <h2 className="text-primary mb-3">Fila de aprovacao</h2>

        {loading ? <p className="mb-0">Carregando requisicoes...</p> : null}

        {!loading && requisicoes.length === 0 ? (
          <p className="text-muted mb-0">Nenhuma requisicao de funcionario encontrada.</p>
        ) : null}

        {!loading && requisicoes.length > 0 ? (
          <div className="row g-3">
            {requisicoes.map((requisicao) => {
              const funcionario = funcionariosMap.get(requisicao.funcionarioId);
              const dados = requisicao.dadosFuncionario;

              return (
                <div className="col-12" key={requisicao.id}>
                  <div className="border rounded p-3 h-100 bg-white">
                    <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                      <div>
                        <h3 className="h5 mb-1">{dados.nome}</h3>
                        <div className="d-flex gap-2 flex-wrap">
                          <span
                            className={`badge ${
                              requisicao.status === 'pendente'
                                ? 'bg-warning text-dark'
                                : requisicao.status === 'aprovada'
                                  ? 'bg-success'
                                  : 'bg-danger'
                            }`}
                          >
                            {requisicao.status}
                          </span>
                          <span className="badge bg-light text-dark">
                            Setor: {dados.setor || 'Sem setor'}
                          </span>
                          <span className="badge bg-light text-dark">
                            Empresa: {dados.empresaNome || 'Sem empresa'}
                          </span>
                        </div>
                      </div>

                      {canUpdate && requisicao.status === 'pendente' ? (
                        <div className="d-flex gap-2">
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            onClick={() => void atualizarRequisicao(requisicao, 'aprovada')}
                          >
                            Aprovar
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm"
                            onClick={() => void atualizarRequisicao(requisicao, 'rejeitada')}
                          >
                            Rejeitar
                          </button>
                        </div>
                      ) : null}
                    </div>

                    <div className="row g-2">
                      <div className="col-md-6">
                        <strong>E-mail:</strong> {dados.email}
                      </div>
                      <div className="col-md-6">
                        <strong>Telefone:</strong> {dados.telefone || 'Nao informado'}
                      </div>
                      <div className="col-md-6">
                        <strong>Funcao:</strong> {dados.funcao || 'Nao informada'}
                      </div>
                      <div className="col-md-6">
                        <strong>Cargo:</strong> {dados.cargo || 'Nao informado'}
                      </div>
                      <div className="col-md-6">
                        <strong>Solicitado por:</strong>{' '}
                        {requisicao.solicitanteNome || requisicao.solicitanteEmail || 'Nao identificado'}
                      </div>
                      <div className="col-md-6">
                        <strong>Login solicitado:</strong>{' '}
                        {dados.criarUsuario
                          ? dados.usuarioEmail || 'Sim'
                          : 'Nao'}
                      </div>
                      <div className="col-md-6">
                        <strong>Status do funcionario:</strong>{' '}
                        {funcionario?.cadastroStatus || 'Nao encontrado'}
                      </div>
                      <div className="col-md-6">
                        <strong>Acesso atual:</strong> {funcionario?.ativo ? 'Ativo' : 'Bloqueado'}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default RequisicoesFuncionariosAdmin;
