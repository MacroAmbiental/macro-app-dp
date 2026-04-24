import React, { useEffect, useMemo, useState } from 'react';
import { collection, doc, getDocs, updateDoc } from 'firebase/firestore';
import Swal from 'sweetalert2';
import { firestoreCollections } from '../../config/firestoreCollections';
import { db } from '../../firebaseConfig';
import {
  APP_SCREENS,
  AppPermission,
  DEFAULT_ROLE_PERMISSIONS,
  ROLE_LABELS,
  UserRole,
  getRoleLabel,
  normalizeUserRole,
  resolvePermissions,
} from '../../config/accessControl';

interface FuncionarioAcesso {
  id: string;
  nome: string;
  email: string;
  empresaNome?: string;
  funcao?: string;
  perfil?: string;
  permissoes?: string[];
  usuarioEmail?: string | null;
  criarUsuario?: boolean;
  ativo?: boolean;
}

const telasAdministrativas = APP_SCREENS.filter(
  (screen) =>
    screen.area === 'private' && screen.permission !== 'dashboard_privado'
);

const telasOperacionais = APP_SCREENS.filter(
  (screen) =>
    screen.area === 'public' && screen.permission !== 'dashboard_publico'
);

const papeisDisponiveis: UserRole[] = [
  'departamento_pessoal',
  'administrador',
  'motorista',
];

const PermissaoAdmin: React.FC = () => {
  const [funcionarios, setFuncionarios] = useState<FuncionarioAcesso[]>([]);
  const [funcionarioSelecionadoId, setFuncionarioSelecionadoId] = useState('');
  const [perfil, setPerfil] = useState<UserRole>('motorista');
  const [permissoes, setPermissoes] = useState<AppPermission[]>(
    DEFAULT_ROLE_PERMISSIONS.motorista
  );
  const [salvando, setSalvando] = useState(false);
  const [carregando, setCarregando] = useState(true);

  const carregarFuncionarios = async () => {
    setCarregando(true);
    const snapshot = await getDocs(collection(db, firestoreCollections.funcionarios));
    const lista = snapshot.docs
      .map((registro) => ({
        id: registro.id,
        ...(registro.data() as Omit<FuncionarioAcesso, 'id'>),
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome));

    setFuncionarios(lista);
    setCarregando(false);
  };

  useEffect(() => {
    carregarFuncionarios();
  }, []);

  const funcionarioSelecionado = useMemo(
    () =>
      funcionarios.find((funcionario) => funcionario.id === funcionarioSelecionadoId) ??
      null,
    [funcionarios, funcionarioSelecionadoId]
  );

  useEffect(() => {
    if (!funcionarioSelecionado) return;

    const proximoPerfil = normalizeUserRole(
      funcionarioSelecionado.perfil || funcionarioSelecionado.funcao
    );

    setPerfil(proximoPerfil === 'cliente' ? 'motorista' : proximoPerfil);
    setPermissoes(
      resolvePermissions(
        proximoPerfil === 'cliente' ? 'motorista' : proximoPerfil,
        funcionarioSelecionado.permissoes ?? null
      )
    );
  }, [funcionarioSelecionado]);

  const alternarPermissao = (permission: AppPermission) => {
    setPermissoes((permissoesAtuais) => {
      const jaExiste = permissoesAtuais.includes(permission);

      if (jaExiste) {
        return permissoesAtuais.filter((item) => item !== permission);
      }

      return [...permissoesAtuais, permission];
    });
  };

  const redefinirPadrao = () => {
    setPermissoes(DEFAULT_ROLE_PERMISSIONS[perfil]);
  };

  const salvar = async () => {
    if (!funcionarioSelecionado) {
      Swal.fire('Selecione um funcionário', 'Escolha um cadastro para editar.', 'warning');
      return;
    }

    const permissoesSalvas = resolvePermissions(perfil, permissoes);

    try {
      setSalvando(true);
      await updateDoc(doc(db, firestoreCollections.funcionarios, funcionarioSelecionado.id), {
        perfil,
        funcao: ROLE_LABELS[perfil],
        permissoes: permissoesSalvas,
      });

      Swal.fire('Permissões salvas', 'As funções do colaborador foram atualizadas.', 'success');
      await carregarFuncionarios();
    } catch (error: any) {
      Swal.fire('Erro', error.message || 'Não foi possível salvar as permissões.', 'error');
    } finally {
      setSalvando(false);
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
          O Departamento Pessoal define o perfil do colaborador e escolhe quais telas ele
          pode acessar no sistema.
        </p>
      </div>

      <div className="card p-4 mb-4">
        <div className="row g-3">
          <div className="col-md-6">
            <label className="form-label">Funcionário</label>
            <select
              className="form-select"
              value={funcionarioSelecionadoId}
              onChange={(event) => setFuncionarioSelecionadoId(event.target.value)}
            >
              <option value="">Selecione...</option>
              {funcionarios.map((funcionario) => (
                <option key={funcionario.id} value={funcionario.id}>
                  {funcionario.nome}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-6">
            <label className="form-label">Perfil</label>
            <select
              className="form-select"
              value={perfil}
              onChange={(event) => {
                const proximoPerfil = event.target.value as UserRole;
                setPerfil(proximoPerfil);
                setPermissoes(DEFAULT_ROLE_PERMISSIONS[proximoPerfil]);
              }}
            >
              {papeisDisponiveis.map((papel) => (
                <option key={papel} value={papel}>
                  {ROLE_LABELS[papel]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {funcionarioSelecionado && (
          <div className="mt-4">
            <div className="row g-3 mb-3">
              <div className="col-md-4">
                <div className="border rounded p-3 h-100">
                  <strong>Nome</strong>
                  <div>{funcionarioSelecionado.nome}</div>
                </div>
              </div>
              <div className="col-md-4">
                <div className="border rounded p-3 h-100">
                  <strong>Login do usuário</strong>
                  <div>{funcionarioSelecionado.usuarioEmail || 'Sem usuário criado'}</div>
                </div>
              </div>
              <div className="col-md-4">
                <div className="border rounded p-3 h-100">
                  <strong>Perfil atual</strong>
                  <div>{getRoleLabel(funcionarioSelecionado.perfil || funcionarioSelecionado.funcao)}</div>
                </div>
              </div>
            </div>

            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <h2 className="h5 mb-0">Telas liberadas</h2>
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={redefinirPadrao}>
                Restaurar padrão do perfil
              </button>
            </div>

            <div className="row g-4">
              <div className="col-lg-6">
                <div className="border rounded p-3 h-100">
                  <h3 className="h6 text-primary">Área administrativa</h3>
                  {telasAdministrativas.map((screen) => (
                    <div className="form-check mt-2" key={screen.permission}>
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id={screen.permission}
                        checked={permissoes.includes(screen.permission)}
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
                  <h3 className="h6 text-primary">Área do motorista</h3>
                  {telasOperacionais.map((screen) => (
                    <div className="form-check mt-2" key={screen.permission}>
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id={screen.permission}
                        checked={permissoes.includes(screen.permission)}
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
              O menu principal é mantido automaticamente conforme o perfil para evitar que o
              usuário fique sem tela inicial.
            </div>

            <button type="button" className="btn btn-primary mt-4" onClick={salvar} disabled={salvando}>
              {salvando ? 'Salvando...' : 'Salvar funções'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default PermissaoAdmin;
