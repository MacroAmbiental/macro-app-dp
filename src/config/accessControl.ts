export type UserRole =
  | 'departamento_pessoal'
  | 'administrador'
  | 'motorista'
  | 'cliente';

export type PermissionPresetRole =
  | 'admin'
  | 'manager'
  | 'editor'
  | 'operator'
  | 'viewer';

export type AppPermission =
  | 'dashboard_privado'
  | 'empresas'
  | 'funcionarios'
  | 'requisicoes_funcionarios'
  | 'permissoes'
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

export type AppIcon =
  | 'home'
  | 'building'
  | 'users'
  | 'truck'
  | 'settings'
  | 'checklist'
  | 'clipboard';

export interface AppScreen {
  permission: AppPermission;
  label: string;
  path: string;
  icon: AppIcon;
  area: AppArea;
  showInSidebar: boolean;
  showInDashboard: boolean;
  hiddenForRoles?: UserRole[];
}

export interface PermissionPresetConfig {
  role: PermissionPresetRole;
  label: string;
  description: string;
  permissions: AppPermission[];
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

export const DEFAULT_APP_SCREENS: AppScreen[] = [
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
    label: 'Funcionarios',
    path: '/admin/funcionarios',
    icon: 'users',
    area: 'private',
    showInSidebar: true,
    showInDashboard: true,
  },
  {
    permission: 'requisicoes_funcionarios',
    label: 'Requisicoes de Funcionarios',
    path: '/admin/requisicoes-funcionarios',
    icon: 'clipboard',
    area: 'private',
    showInSidebar: true,
    showInDashboard: true,
  },
  {
    permission: 'permissoes',
    label: 'Permissoes',
    path: '/admin/permissoes',
    icon: 'settings',
    area: 'private',
    showInSidebar: true,
    showInDashboard: false,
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
    label: 'Funções e Cargos',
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
    label: 'Historico de Checklist',
    path: '/historico-checklist',
    icon: 'checklist',
    area: 'public',
    showInSidebar: true,
    showInDashboard: true,
  },
];

export const DEFAULT_PERMISSION_PRESET_CONFIGS: PermissionPresetConfig[] = [
  {
    role: 'admin',
    label: 'Administrador',
    description:
      'Tem controle total do sistema, incluindo cadastros, permissoes e rotinas operacionais.',
    permissions: DEFAULT_APP_SCREENS.map((screen) => screen.permission),
  },
  {
    role: 'manager',
    label: 'Gerente',
    description:
      'Acompanha a gestao e pode administrar areas importantes do sistema no dia a dia.',
    permissions: [
      'dashboard_privado',
      'empresas',
      'funcionarios',
      'equipamentos',
      'funcoes',
      'setores',
      'novo_checklist',
      'relacionar_checklist',
      'legendas',
      'respostas_checklist',
    ],
  },
  {
    role: 'editor',
    label: 'Editor',
    description:
      'Pode criar e editar informacoes, cadastros e configuracoes liberadas para a operacao.',
    permissions: [
      'dashboard_privado',
      'equipamentos',
      'novo_checklist',
      'relacionar_checklist',
      'legendas',
    ],
  },
  {
    role: 'operator',
    label: 'Operador',
    description:
      'Usa as funcoes operacionais do dia a dia para executar tarefas e lancar informacoes.',
    permissions: [
      'dashboard_publico',
      'lancar_checklist',
      'historico_checklist',
    ],
  },
  {
    role: 'viewer',
    label: 'Visualizador',
    description:
      'Pode consultar dados e resultados do sistema, sem permissao para alterar informacoes.',
    permissions: ['dashboard_privado', 'respostas_checklist'],
  },
];

export const PERMISSION_PRESET_LABELS: Record<PermissionPresetRole, string> =
  Object.fromEntries(
    DEFAULT_PERMISSION_PRESET_CONFIGS.map((preset) => [preset.role, preset.label])
  ) as Record<PermissionPresetRole, string>;

export const PERMISSION_PRESET_DESCRIPTIONS: Record<PermissionPresetRole, string> =
  Object.fromEntries(
    DEFAULT_PERMISSION_PRESET_CONFIGS.map((preset) => [preset.role, preset.description])
  ) as Record<PermissionPresetRole, string>;

export const DEFAULT_PERMISSION_PRESET_PERMISSIONS: Record<
  PermissionPresetRole,
  AppPermission[]
> = Object.fromEntries(
  DEFAULT_PERMISSION_PRESET_CONFIGS.map((preset) => [preset.role, preset.permissions])
) as Record<PermissionPresetRole, AppPermission[]>;

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, AppPermission[]> = {
  departamento_pessoal: [
    'dashboard_privado',
    'empresas',
    'funcionarios',
    'requisicoes_funcionarios',
    'permissoes',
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

const getPresetPermissionsMap = (
  presetConfigs: PermissionPresetConfig[] = DEFAULT_PERMISSION_PRESET_CONFIGS
) =>
  Object.fromEntries(
    presetConfigs.map((preset) => [preset.role, preset.permissions])
  ) as Record<PermissionPresetRole, AppPermission[]>;

export const isAppPermission = (
  permission: string,
  screens: AppScreen[] = DEFAULT_APP_SCREENS
): permission is AppPermission =>
  screens.some((screen) => screen.permission === permission);

export const normalizeUserRole = (value?: string | null): UserRole => {
  if (!value) return DEFAULT_BASE_ROLE;

  const normalizedValue = value.trim().toLowerCase();
  return LEGACY_ROLE_ALIASES[normalizedValue] ?? DEFAULT_BASE_ROLE;
};

export const resolvePermissions = (
  role: UserRole,
  customPermissions?: string[] | null,
  screens: AppScreen[] = DEFAULT_APP_SCREENS
): AppPermission[] => {
  const basePermissions = DEFAULT_ROLE_PERMISSIONS[role] ?? [];

  if (customPermissions == null) {
    return basePermissions;
  }

  const normalizedPermissions = (customPermissions ?? []).filter(
    (permission): permission is AppPermission => isAppPermission(permission, screens)
  );

  return Array.from(
    new Set([...(REQUIRED_ROLE_PERMISSIONS[role] ?? []), ...normalizedPermissions])
  );
};

export const resolvePermissionPresetPermissions = (
  presetRole: PermissionPresetRole,
  customPermissions?: string[] | null,
  screens: AppScreen[] = DEFAULT_APP_SCREENS,
  presetConfigs: PermissionPresetConfig[] = DEFAULT_PERMISSION_PRESET_CONFIGS
): AppPermission[] => {
  const presetPermissionsMap = getPresetPermissionsMap(presetConfigs);
  const basePermissions = presetPermissionsMap[presetRole] ?? [];
  const sourcePermissions =
    customPermissions == null
      ? basePermissions
      : customPermissions.filter((permission): permission is AppPermission =>
          isAppPermission(permission, screens)
        );

  const hasPrivateScreen = sourcePermissions.some(
    (permission) => getAppScreenByPermission(permission, screens)?.area === 'private'
  );
  const hasPublicScreen = sourcePermissions.some(
    (permission) => getAppScreenByPermission(permission, screens)?.area === 'public'
  );

  return Array.from(
    new Set([
      ...(hasPrivateScreen ? (['dashboard_privado'] as AppPermission[]) : []),
      ...(hasPublicScreen ? (['dashboard_publico'] as AppPermission[]) : []),
      ...sourcePermissions,
    ])
  );
};

export const getRoleLabel = (role?: string | null): string =>
  ROLE_LABELS[normalizeUserRole(role)] ?? 'Departamento pessoal';

export const getAccessLabel = (
  permissions: AppPermission[],
  screens: AppScreen[] = DEFAULT_APP_SCREENS
): string => {
  const hasPrivateAccess = permissions.some(
    (permission) => getAppScreenByPermission(permission, screens)?.area === 'private'
  );
  const hasPublicAccess = permissions.some(
    (permission) => getAppScreenByPermission(permission, screens)?.area === 'public'
  );

  if (hasPrivateAccess && hasPublicAccess) return 'Acesso administrativo e operacional';
  if (hasPrivateAccess) return 'Acesso administrativo';
  if (hasPublicAccess) return 'Acesso operacional';

  return 'Sem permissoes vinculadas';
};

export const getAppScreenByPermission = (
  permission: AppPermission,
  screens: AppScreen[] = DEFAULT_APP_SCREENS
): AppScreen | undefined =>
  screens.find((screen) => screen.permission === permission);

export const getSidebarScreens = (
  permissions: AppPermission[],
  area: AppArea,
  role?: UserRole,
  screens: AppScreen[] = DEFAULT_APP_SCREENS
): AppScreen[] =>
  screens.filter(
    (screen) =>
      screen.area === area &&
      screen.showInSidebar &&
      permissions.includes(screen.permission) &&
      !(role && screen.hiddenForRoles?.includes(role))
  );

export const getDashboardScreens = (
  permissions: AppPermission[],
  area: AppArea,
  role?: UserRole,
  screens: AppScreen[] = DEFAULT_APP_SCREENS
): AppScreen[] =>
  screens.filter(
    (screen) =>
      screen.area === area &&
      screen.showInDashboard &&
      permissions.includes(screen.permission) &&
      !(role && screen.hiddenForRoles?.includes(role))
  );

export const getDefaultRoute = (
  permissions: AppPermission[],
  screens: AppScreen[] = DEFAULT_APP_SCREENS
): string => {
  const privateHome = permissions.includes('dashboard_privado')
    ? getAppScreenByPermission('dashboard_privado', screens)?.path ?? '/dashboard'
    : null;

  if (privateHome) return privateHome;

  const firstPublicScreen = screens.find(
    (screen) =>
      screen.area === 'public' && permissions.includes(screen.permission)
  );

  return firstPublicScreen?.path ?? '/login';
};
