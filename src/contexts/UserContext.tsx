import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, doc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { appConfig } from '../config/appConfig';
import { auth, db } from '../firebaseConfig';
import { firestoreCollections } from '../config/firestoreCollections';
import {
  AppPermission,
  DEFAULT_BASE_ROLE,
  DEFAULT_ROLE_PERMISSIONS,
  ROLE_LABELS,
  UserRole,
  normalizeUserRole,
  resolvePermissions,
} from '../config/accessControl';

export interface User {
  email: string | null;
  uid: string | null;
  displayName: string | null;
  empresaNome?: string | null;
  funcao?: string | null;
  role: UserRole;
  permissions: AppPermission[];
  ativo: boolean;
  funcionarioId?: string | null;
  equipamentoTitularId?: string | null;
}

interface UserContextType {
  user: User | null;
  loading: boolean;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  logout: () => void;
}

const UserContext = createContext<UserContextType | undefined>(undefined);
const PERMISSOES_MIGRACAO_POR_PERFIL: Partial<Record<UserRole, AppPermission[]>> = {
  departamento_pessoal: ['setores'],
  administrador: ['setores'],
};
const BOOTSTRAP_ADMIN_EMAIL = appConfig.auth.bootstrapAdminEmail.toLowerCase();

export const UserProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setLoading(false);
        return;
      }

      let nome: string | null = firebaseUser.displayName ?? null;
      let empresaNome: string | null = null;
      let funcao: string | null = null;
      let equipamentoTitularId: string | null = null;
      let role: UserRole = DEFAULT_BASE_ROLE;
      let permissions: AppPermission[] = resolvePermissions(DEFAULT_BASE_ROLE);
      let ativo = true;
      let funcionarioId: string | null = null;

      try {
        const funcionariosCollection = collection(db, firestoreCollections.funcionarios);
        const consultasFuncionario = [
          query(funcionariosCollection, where('authUid', '==', firebaseUser.uid)),
          query(
            funcionariosCollection,
            where('usuarioEmail', '==', firebaseUser.email ?? '')
          ),
          query(funcionariosCollection, where('email', '==', firebaseUser.email ?? '')),
        ];

        for (const consulta of consultasFuncionario) {
          const resultado = await getDocs(consulta);

          if (!resultado.empty) {
            const registro = resultado.docs[0];
            const dados = registro.data();

            funcionarioId = registro.id;
            nome = dados.nome || nome;
            empresaNome = dados.empresaNome || null;
            funcao = dados.funcao || null;
            equipamentoTitularId = dados.equipamentoTitularId || null;
            ativo = dados.ativo !== false;
            role = normalizeUserRole(dados.perfil || dados.funcao);
            permissions = resolvePermissions(role, dados.permissoes);

            const permissoesMigracao =
              PERMISSOES_MIGRACAO_POR_PERFIL[role] ?? [];
            const permissoesAtualizadas = Array.from(
              new Set([...permissions, ...permissoesMigracao])
            );

            if (permissoesAtualizadas.length !== permissions.length) {
              await setDoc(
                doc(db, firestoreCollections.funcionarios, registro.id),
                {
                  permissoes: permissoesAtualizadas,
                },
                { merge: true }
              );
              permissions = permissoesAtualizadas;
            }
            break;
          }
        }

        if (
          !funcionarioId &&
          (firebaseUser.email ?? '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL
        ) {
          const perfilBootstrap: UserRole = 'departamento_pessoal';
          const permissoesBootstrap = DEFAULT_ROLE_PERMISSIONS[perfilBootstrap];

          await setDoc(
            doc(db, firestoreCollections.funcionarios, firebaseUser.uid),
            {
              nome: nome || appConfig.brand.bootstrapDepartmentName,
              email: firebaseUser.email,
              telefone: '',
              funcao: ROLE_LABELS[perfilBootstrap],
              perfil: perfilBootstrap,
              permissoes: permissoesBootstrap,
              empresaId: '',
              empresaNome: appConfig.brand.defaultCompanyName,
              equipamentoTitularId: null,
              ativo: true,
              criarUsuario: true,
              usuarioEmail: firebaseUser.email,
              authUid: firebaseUser.uid,
            },
            { merge: true }
          );

          nome = nome || appConfig.brand.bootstrapDepartmentName;
          empresaNome = appConfig.brand.defaultCompanyName;
          funcao = ROLE_LABELS[perfilBootstrap];
          role = perfilBootstrap;
          permissions = resolvePermissions(perfilBootstrap, permissoesBootstrap);
          ativo = true;
          funcionarioId = firebaseUser.uid;
        }

        if (!funcionarioId) {
          const clientesQuery = query(
            collection(db, firestoreCollections.clientes),
            where('email', '==', firebaseUser.email ?? '')
          );
          const clientesSnapshot = await getDocs(clientesQuery);

          if (!clientesSnapshot.empty) {
            const dadosCliente = clientesSnapshot.docs[0].data();
            nome = dadosCliente.nome || nome;
            empresaNome = dadosCliente.empresaNome || null;
            funcao = dadosCliente.funcao || null;
            role = 'cliente';
            permissions = resolvePermissions('cliente');
          }
        }
      } catch (error) {
        console.error('Erro ao buscar dados do usuário:', error);
      }

      setUser({
        email: firebaseUser.email,
        uid: firebaseUser.uid,
        displayName: nome,
        empresaNome,
        funcao,
        role,
        permissions,
        ativo,
        funcionarioId,
        equipamentoTitularId,
      });

      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const logout = () => {
    signOut(auth)
      .then(() => setUser(null))
      .catch((error) => console.error('Erro ao fazer logout:', error));
  };

  return (
    <UserContext.Provider value={{ user, loading, setUser, logout }}>
      {children}
    </UserContext.Provider>
  );
};

export const useUser = (): UserContextType => {
  const context = useContext(UserContext);

  if (!context) {
    throw new Error('useUser deve ser usado dentro de um UserProvider');
  }

  return context;
};
