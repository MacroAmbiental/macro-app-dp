export type UserRole =
  | 'departamento_pessoal'
  | 'administrador'
  | 'motorista'
  | 'cliente';

export type AppPermission =
  | 'dashboard_privado'
  | 'empresas'
  | 'funcionarios'
  | 'equipamentos'
  | 'funcoes'
  | 'setores'
  | 'novo_checklist'
  | 'relacionar_checklist'
  | 'legendas'
  | 'respostas_checklist'
  | 'dashboard_publico'
  | 'lancar_checklist'
  | 'historico_checklist';

export type AppArea = 'private' | 'public';

export interface AppScreen {
  permission: AppPermission;
  label: string;
  path: string;
  icon: 'home' | 'building' | 'users' | 'truck' | 'settings' | 'checklist' | 'clipboard';
  area: AppArea;
  showInSidebar: boolean;
  showInDashboard: boolean;
  hiddenForRoles?: UserRole[];
}

export const ROLE_LABELS: Record<UserRole, string> = {
  departamento_pessoal: 'Departamento pessoal',
  administrador: 'Administrador',
  motorista: 'Motorista',
  cliente: 'Cliente',
};

export const DEFAULT_BASE_ROLE: UserRole = 'departamento_pessoal';

const LEGACY_ROLE_ALIASES: Record<string, UserRole> = {
  administrador: 'administrador',
  admin: 'administrador',
  'departamento pessoal': 'departamento_pessoal',
  departamento_pessoal: 'departamento_pessoal',
  dp: 'departamento_pessoal',
  motorista: 'motorista',
  operador: 'motorista',
  'operador/motorista': 'motorista',
  cliente: 'cliente',
};

export const APP_SCREENS: AppScreen[] = [
  {
    permission: 'dashboard_privado',
    label: 'Menu',
    path: '/dashboard',
    icon: 'home',
    area: 'private',
    showInSidebar: true,
    showInDashboard: false,
  },
  {
    permission: 'empresas',
    label: 'Empresas',
    path: '/admin/empresas',
    icon: 'building',
    area: 'private',
    showInSidebar: true,
    showInDashboard: true,
  },
  {
    permission: 'funcionarios',
    label: 'Funcionários',
    path: '/admin/funcionarios',
    icon: 'users',
    area: 'private',
    showInSidebar: true,
    showInDashboard: true,
  },
  {
    permission: 'equipamentos',
    label: 'Equipamento',
    path: '/admin/novo-equipamento',
    icon: 'truck',
    area: 'private',
    showInSidebar: true,
    showInDashboard: true,
  },
  {
    permission: 'funcoes',
    label: 'Funções',
    path: '/admin/funcoes',
    icon: 'settings',
    area: 'private',
    showInSidebar: true,
    showInDashboard: true,
  },
  {
    permission: 'setores',
    label: 'Setores',
    path: '/admin/setores',
    icon: 'settings',
    area: 'private',
    showInSidebar: true,
    showInDashboard: true,
  },
  {
    permission: 'novo_checklist',
    label: 'Checklist',
    path: '/admin/novo-checklist',
    icon: 'checklist',
    area: 'private',
    showInSidebar: true,
    showInDashboard: true,
  },
  {
    permission: 'relacionar_checklist',
    label: 'Relacionar Checklist ao Equipamento',
    path: '/admin/relacionar-checklist',
    icon: 'settings',
    area: 'private',
    showInSidebar: true,
    showInDashboard: true,
  },
  {
    permission: 'legendas',
    label: 'Legendas',
    path: '/legendas',
    icon: 'settings',
    area: 'private',
    showInSidebar: true,
    showInDashboard: true,
  },
  {
    permission: 'respostas_checklist',
    label: 'Respostas dos Checklists',
    path: '/respostas-checklist',
    icon: 'clipboard',
    area: 'private',
    showInSidebar: true,
    showInDashboard: true,
  },
  {
    permission: 'dashboard_publico',
    label: 'Menu',
    path: '/dashboard-cliente-publico',
    icon: 'home',
    area: 'public',
    showInSidebar: true,
    showInDashboard: false,
  },
  {
    permission: 'lancar_checklist',
    label: 'Abrir Check List',
    path: '/lancar-checklist',
    icon: 'clipboard',
    area: 'public',
    showInSidebar: true,
    showInDashboard: true,
  },
  {
    permission: 'historico_checklist',
    label: 'Histórico de Checklist',
    path: '/historico-checklist',
    icon: 'checklist',
    area: 'public',
    showInSidebar: true,
    showInDashboard: true,
  },
];

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, AppPermission[]> = {
  departamento_pessoal: [
    'dashboard_privado',
    'empresas',
    'funcionarios',
    'equipamentos',
    'funcoes',
    'setores',
  ],
  administrador: [
    'dashboard_privado',
    'empresas',
    'funcionarios',
    'equipamentos',
    'setores',
    'novo_checklist',
    'relacionar_checklist',
    'legendas',
    'respostas_checklist',
  ],
  motorista: [
    'dashboard_publico',
    'lancar_checklist',
    'historico_checklist',
  ],
  cliente: ['dashboard_publico'],
};

const REQUIRED_ROLE_PERMISSIONS: Record<UserRole, AppPermission[]> = {
  departamento_pessoal: ['dashboard_privado'],
  administrador: ['dashboard_privado'],
  motorista: ['dashboard_publico'],
  cliente: ['dashboard_publico'],
};

export const normalizeUserRole = (value?: string | null): UserRole => {
  if (!value) return DEFAULT_BASE_ROLE;

  const normalizedValue = value.trim().toLowerCase();
  return LEGACY_ROLE_ALIASES[normalizedValue] ?? DEFAULT_BASE_ROLE;
};

export const resolvePermissions = (
  role: UserRole,
  customPermissions?: string[] | null
): AppPermission[] => {
  const basePermissions = DEFAULT_ROLE_PERMISSIONS[role] ?? [];

  if (customPermissions == null) {
    return basePermissions;
  }

  const normalizedPermissions = (customPermissions ?? []).filter(
    (permission): permission is AppPermission =>
      APP_SCREENS.some((screen) => screen.permission === permission)
  );

  return Array.from(
    new Set([...(REQUIRED_ROLE_PERMISSIONS[role] ?? []), ...normalizedPermissions])
  );
};

export const getRoleLabel = (role?: string | null): string =>
  ROLE_LABELS[normalizeUserRole(role)] ?? 'Departamento pessoal';

export const getAppScreenByPermission = (
  permission: AppPermission
): AppScreen | undefined =>
  APP_SCREENS.find((screen) => screen.permission === permission);

export const getSidebarScreens = (
  permissions: AppPermission[],
  area: AppArea,
  role?: UserRole
): AppScreen[] =>
  APP_SCREENS.filter(
    (screen) =>
      screen.area === area &&
      screen.showInSidebar &&
      permissions.includes(screen.permission) &&
      !(role && screen.hiddenForRoles?.includes(role))
  );

export const getDashboardScreens = (
  permissions: AppPermission[],
  area: AppArea,
  role?: UserRole
): AppScreen[] =>
  APP_SCREENS.filter(
    (screen) =>
      screen.area === area &&
      screen.showInDashboard &&
      permissions.includes(screen.permission) &&
      !(role && screen.hiddenForRoles?.includes(role))
  );

export const getDefaultRoute = (permissions: AppPermission[]): string => {
  const privateHome = permissions.includes('dashboard_privado')
    ? '/dashboard'
    : null;

  if (privateHome) return privateHome;

  const firstPublicScreen = APP_SCREENS.find(
    (screen) =>
      screen.area === 'public' && permissions.includes(screen.permission)
  );

  return firstPublicScreen?.path ?? '/login';
};
