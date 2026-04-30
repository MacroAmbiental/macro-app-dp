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
  getAppScreenByPermission,
  PermissionPresetRole,
  UserRole,
} from '../config/accessControl';
import { useAccessCatalog } from './AccessCatalogContext';
import { PermissaoAcesso } from '../types/PermissaoAcesso';
import { PermissionAction } from '../types/PermissaoAcesso';
import { PermissaoUsuarioVinculada } from '../types/PermissaoUsuarioVinculada';
import {
  buildUserPermissionAccess,
  profileMatchesEmployee,
} from '../utils/accessProfiles';

export interface User {
  email: string | null;
  uid: string | null;
  displayName: string | null;
  empresaNome?: string | null;
  funcao?: string | null;
  cargo?: string | null;
  setor?: string | null;
  role: UserRole;
  permissions: AppPermission[];
  viewOnlyPermissions: AppPermission[];
  permissionActions: Partial<Record<AppPermission, PermissionAction[]>>;
  screenRoles: Partial<Record<AppPermission, PermissionPresetRole>>;
  ativo: boolean;
  funcionarioId?: string | null;
  equipamentoTitularId?: string | null;
  semPermissaoVinculada?: boolean;
}

interface UserContextType {
  user: User | null;
  loading: boolean;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  logout: () => void;
}

const UserContext = createContext<UserContextType | undefined>(undefined);
const BOOTSTRAP_ADMIN_EMAIL = appConfig.auth.bootstrapAdminEmail.toLowerCase();
const SYSTEM_ADMIN_EMAILS = appConfig.auth.systemAdminEmails;
const SYSTEM_ADMIN_PERMISSIONS: AppPermission[] = [
  'dashboard_privado',
  'empresas',
  'funcoes',
  'setores',
  'permissoes',
  'funcionarios',
  'requisicoes_funcionarios',
];

export const UserProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { loading: loadingCatalogo, presetConfigs, screens } = useAccessCatalog();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (loadingCatalogo) {
      setLoading(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setLoading(false);
        return;
      }

      let nome: string | null = firebaseUser.displayName ?? null;
      let empresaNome: string | null = null;
      let funcao: string | null = null;
      let cargo: string | null = null;
      let setor: string | null = null;
      let equipamentoTitularId: string | null = null;
      let empresaId: string | null = null;
      let role: UserRole = DEFAULT_BASE_ROLE;
      let permissions: AppPermission[] = [];
      let viewOnlyPermissions: AppPermission[] = [];
      let permissionActions: Partial<Record<AppPermission, PermissionAction[]>> = {};
      let screenRoles: Partial<Record<AppPermission, PermissionPresetRole>> = {};
      let ativo = true;
      let funcionarioId: string | null = null;
      let setorFuncionario: string | null = null;
      let semPermissaoVinculada = false;
      let permissoesUsuario: PermissaoUsuarioVinculada[] = [];
      let permissoesCustomizadas: PermissaoUsuarioVinculada[] = [];

      try {
        const emailNormalizado = (firebaseUser.email ?? '').toLowerCase();
        const isSystemAdminEmail = SYSTEM_ADMIN_EMAILS.includes(emailNormalizado);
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
            empresaId = dados.empresaId || null;
            empresaNome = dados.empresaNome || null;
            funcao = dados.funcao || null;
            cargo = dados.cargo || null;
            setorFuncionario = dados.setor || null;
            setor = dados.setor || null;
            equipamentoTitularId = dados.equipamentoTitularId || null;
            ativo = dados.ativo !== false;
            permissoesUsuario = (dados.permissoesUsuario ?? []) as PermissaoUsuarioVinculada[];
            permissoesCustomizadas = (dados.permissoesCustomizadas ?? []) as PermissaoUsuarioVinculada[];
            break;
          }
        }

        if (funcionarioId) {
          const permissoesAcessoSnapshot = await getDocs(
            collection(db, firestoreCollections.permissoesAcesso)
          );
          const perfisAcesso = permissoesAcessoSnapshot.docs.map((registro) => ({
            id: registro.id,
            ...(registro.data() as Omit<PermissaoAcesso, 'id'>),
          }));
          const perfisVinculados = perfisAcesso.filter((perfilAcesso) =>
            profileMatchesEmployee(perfilAcesso, {
              funcionarioId,
              setor: setorFuncionario,
              funcao,
              cargo,
              empresaId,
              empresaNome,
            })
          );
          const mapaPermissoesUsuario = new Map(
            permissoesUsuario.map((permissao) => [permissao.permissaoId, permissao])
          );
          const perfisEfetivos = perfisVinculados.map((perfilAcesso) => {
            const override = perfilAcesso.id
              ? mapaPermissoesUsuario.get(perfilAcesso.id)
              : undefined;

            if (!override) return perfilAcesso;

            return {
              ...perfilAcesso,
              rolePadrao: override.rolePadrao,
              permissoes: override.permissoes,
              regrasTelas: override.regrasTelas ?? perfilAcesso.regrasTelas,
            };
          });
          const usarPermissoesExplicitas =
            permissoesUsuario.length > 0 || permissoesCustomizadas.length > 0;
          const perfisDiretos = permissoesUsuario
            .filter(
              (permissaoUsuario) =>
                !perfisEfetivos.some((perfilAcesso) => perfilAcesso.id === permissaoUsuario.permissaoId)
            )
            .map((permissaoUsuario) => {
              const perfilBase = perfisAcesso.find(
                (perfilAcesso) => perfilAcesso.id === permissaoUsuario.permissaoId
              );

              if (perfilBase) {
                return {
                  ...perfilBase,
                  rolePadrao: permissaoUsuario.rolePadrao,
                  permissoes: permissaoUsuario.permissoes,
                  regrasTelas: permissaoUsuario.regrasTelas ?? perfilBase.regrasTelas,
                };
              }

              return {
                id: permissaoUsuario.permissaoId,
                nome: permissaoUsuario.nome,
                rolePadrao: permissaoUsuario.rolePadrao,
                permissoes: permissaoUsuario.permissoes,
                regrasTelas: permissaoUsuario.regrasTelas,
                regrasEscopo: [],
                setores: [],
                funcoes: [],
                cargos: [],
                empresasIds: [],
                funcionariosIds: [funcionarioId],
                empresasNomes: [],
                funcionariosNomes: [],
              };
            });
          const perfisCustomizados = permissoesCustomizadas.map((permissaoCustomizada) => ({
            id: permissaoCustomizada.permissaoId,
            nome: permissaoCustomizada.nome,
            rolePadrao: permissaoCustomizada.rolePadrao,
            permissoes: permissaoCustomizada.permissoes,
            regrasTelas: permissaoCustomizada.regrasTelas,
            regrasEscopo: [],
            setores: [],
            funcoes: [],
            cargos: [],
            empresasIds: [],
            funcionariosIds: [],
            empresasNomes: [],
            funcionariosNomes: [],
          }));
          const perfisTotais = usarPermissoesExplicitas
            ? [...perfisDiretos, ...perfisCustomizados]
            : [...perfisEfetivos, ...perfisDiretos, ...perfisCustomizados];

          if (perfisTotais.length > 0) {
            const acessoEfetivo = buildUserPermissionAccess(
              perfisTotais,
              [],
              screens
            );

            permissions = acessoEfetivo.permissions;
            viewOnlyPermissions = acessoEfetivo.viewOnlyPermissions;
            permissionActions = acessoEfetivo.permissionActions;
            screenRoles = acessoEfetivo.screenRoles;

            const possuiAcessoPrivado = permissions.some((permission) =>
              getAppScreenByPermission(permission, screens)?.area === 'private'
            );
            const possuiAcessoPublico = permissions.some((permission) =>
              getAppScreenByPermission(permission, screens)?.area === 'public'
            );

            if (possuiAcessoPrivado) {
              role = 'administrador';
            } else if (possuiAcessoPublico) {
              role = 'motorista';
            }
          } else {
            permissions = [];
            viewOnlyPermissions = [];
            permissionActions = {};
            screenRoles = {};
            semPermissaoVinculada = true;
          }
        }

        if (!funcionarioId && emailNormalizado === BOOTSTRAP_ADMIN_EMAIL) {
          await setDoc(
            doc(db, firestoreCollections.funcionarios, firebaseUser.uid),
            {
              nome: nome || appConfig.brand.bootstrapDepartmentName,
              email: firebaseUser.email,
              telefone: '',
              funcao: appConfig.brand.bootstrapDepartmentName,
              cargo: '',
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
          funcao = appConfig.brand.bootstrapDepartmentName;
          cargo = '';
          role = DEFAULT_BASE_ROLE;
          permissions = [];
          viewOnlyPermissions = [];
          ativo = true;
          funcionarioId = firebaseUser.uid;
          semPermissaoVinculada = true;
        }

        if (isSystemAdminEmail) {
          await setDoc(
            doc(db, firestoreCollections.funcionarios, funcionarioId ?? firebaseUser.uid),
            {
              nome: nome || 'Administrador do Sistema',
              email: firebaseUser.email,
              funcao: funcao || 'Administrador do Sistema',
              cargo: cargo || 'Administrador do Sistema',
              empresaId: empresaId || '',
              empresaNome: empresaNome || appConfig.brand.defaultCompanyName,
              ativo: true,
              criarUsuario: true,
              usuarioEmail: firebaseUser.email,
              authUid: firebaseUser.uid,
            },
            { merge: true }
          );

          role = 'administrador';
          permissions = SYSTEM_ADMIN_PERMISSIONS;
          viewOnlyPermissions = [];
          permissionActions = Object.fromEntries(
            SYSTEM_ADMIN_PERMISSIONS.map((permission) => [
              permission,
              ['view', 'create', 'edit', 'delete'] satisfies PermissionAction[],
            ])
          ) as Partial<Record<AppPermission, PermissionAction[]>>;
          screenRoles = Object.fromEntries(
            SYSTEM_ADMIN_PERMISSIONS.map((permission) => [permission, 'admin'])
          ) as Partial<Record<AppPermission, PermissionPresetRole>>;
          ativo = true;
          funcionarioId = funcionarioId ?? firebaseUser.uid;
          semPermissaoVinculada = false;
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
            permissions = ['dashboard_publico'];
            viewOnlyPermissions = [];
            permissionActions = {
              dashboard_publico: ['view'],
            };
            screenRoles = {
              dashboard_publico: 'viewer',
            };
            semPermissaoVinculada = false;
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
        cargo,
        setor,
        role,
        permissions,
        viewOnlyPermissions,
        permissionActions,
        screenRoles,
        ativo,
        funcionarioId,
        equipamentoTitularId,
        semPermissaoVinculada,
      });

      setLoading(false);
    });

    return unsubscribe;
  }, [loadingCatalogo, presetConfigs, screens]);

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
