import {
  AppScreen,
  DEFAULT_APP_SCREENS,
  DEFAULT_PERMISSION_PRESET_CONFIGS,
  PermissionPresetRole,
  PermissionPresetConfig,
  resolvePermissionPresetPermissions,
} from '../config/accessControl';
import {
  PermissaoAcesso,
  PermissionAction,
  PermissaoTela,
  RegraEscopoPermissao,
} from '../types/PermissaoAcesso';
import { PermissaoUsuarioVinculada } from '../types/PermissaoUsuarioVinculada';

export const normalizeAccessValue = (value?: string | null) =>
  (value || '').replace(/\s+/g, ' ').trim().toLocaleLowerCase('pt-BR');

export const normalizeSectorName = normalizeAccessValue;

export const normalizeScopeRules = (rules?: RegraEscopoPermissao[] | null) =>
  (rules ?? [])
    .map((rule) => ({
      setor: (rule.setor || '').replace(/\s+/g, ' ').trim() || null,
      funcao: (rule.funcao || '').replace(/\s+/g, ' ').trim() || null,
      cargo: (rule.cargo || '').replace(/\s+/g, ' ').trim() || null,
      empresaId: (rule.empresaId || '').trim() || null,
      empresaNome: (rule.empresaNome || '').replace(/\s+/g, ' ').trim() || null,
      funcionarioId: (rule.funcionarioId || '').trim() || null,
      funcionarioNome: (rule.funcionarioNome || '').replace(/\s+/g, ' ').trim() || null,
    }))
    .filter(
      (rule) =>
        !!rule.setor ||
        !!rule.funcao ||
        !!rule.cargo ||
        !!rule.empresaId ||
        !!rule.empresaNome ||
        !!rule.funcionarioId
    );

export const scopeRuleMatchesEmployee = (
  rule: RegraEscopoPermissao,
  employeeData: {
    funcionarioId?: string | null;
    setor?: string | null;
    funcao?: string | null;
    cargo?: string | null;
    empresaId?: string | null;
    empresaNome?: string | null;
  }
) => {
  const normalizedRule = normalizeScopeRules([rule])[0];
  if (!normalizedRule) return false;

  if (
    normalizedRule.funcionarioId &&
    normalizedRule.funcionarioId !== (employeeData.funcionarioId || '').trim()
  ) {
    return false;
  }

  if (
    normalizedRule.setor &&
    normalizeAccessValue(normalizedRule.setor) !== normalizeAccessValue(employeeData.setor)
  ) {
    return false;
  }

  if (
    normalizedRule.funcao &&
    normalizeAccessValue(normalizedRule.funcao) !== normalizeAccessValue(employeeData.funcao)
  ) {
    return false;
  }

  if (
    normalizedRule.cargo &&
    normalizeAccessValue(normalizedRule.cargo) !== normalizeAccessValue(employeeData.cargo)
  ) {
    return false;
  }

  if (
    normalizedRule.empresaId &&
    normalizedRule.empresaId !== (employeeData.empresaId || '').trim()
  ) {
    return false;
  }

  if (
    normalizedRule.empresaNome &&
    normalizeAccessValue(normalizedRule.empresaNome) !==
      normalizeAccessValue(employeeData.empresaNome)
  ) {
    return false;
  }

  return true;
};

export const formatScopeRuleLabel = (rule: RegraEscopoPermissao) => {
  const parts = [
    rule.setor ? `Setor: ${rule.setor}` : null,
    rule.funcao ? `Funcao: ${rule.funcao}` : null,
    rule.cargo ? `Cargo: ${rule.cargo}` : null,
    rule.empresaNome ? `Empresa: ${rule.empresaNome}` : null,
    rule.funcionarioNome ? `Funcionario: ${rule.funcionarioNome}` : null,
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(' | ') : 'Regra sem escopo';
};

export const getMatchingScopeRuleLabels = (
  profile: PermissaoAcesso,
  employeeData: {
    funcionarioId?: string | null;
    setor?: string | null;
    funcao?: string | null;
    cargo?: string | null;
    empresaId?: string | null;
    empresaNome?: string | null;
  }
) =>
  normalizeScopeRules(profile.regrasEscopo)
    .filter((rule) => scopeRuleMatchesEmployee(rule, employeeData))
    .map((rule) => formatScopeRuleLabel(rule));

export const PERMISSION_ACTIONS: PermissionAction[] = [
  'view',
  'create',
  'edit',
  'delete',
];

const ROLE_PRIORITY: Record<PermissionPresetRole, number> = {
  viewer: 1,
  operator: 2,
  editor: 3,
  manager: 4,
  admin: 5,
};

const DEFAULT_ACTIONS_BY_ROLE: Record<PermissionPresetRole, PermissionAction[]> = {
  viewer: ['view'],
  operator: ['view', 'create', 'edit'],
  editor: ['view', 'create', 'edit'],
  manager: ['view', 'create', 'edit', 'delete'],
  admin: ['view', 'create', 'edit', 'delete'],
};

const dedupeActions = (actions: PermissionAction[]) =>
  PERMISSION_ACTIONS.filter((action) => actions.includes(action));

export const getDefaultActionsForRole = (role: PermissionPresetRole) =>
  DEFAULT_ACTIONS_BY_ROLE[role] ?? ['view'];

const isPermissionAction = (value: string): value is PermissionAction =>
  PERMISSION_ACTIONS.includes(value as PermissionAction);

export const normalizePermissionRules = (
  rules?: PermissaoTela[] | null,
  legacyPermissions?: string[] | null,
  rolePadrao: PermissionPresetRole = 'viewer',
  screens: AppScreen[] = DEFAULT_APP_SCREENS
) => {
  const normalizedRules = (rules ?? [])
    .map((rule) => {
      const screen = screens.find((item) => item.permission === rule.permission);

      if (!screen) return null;

      const actions = dedupeActions(
        (rule.actions ?? []).filter((action): action is PermissionAction =>
          isPermissionAction(action)
        )
      );

      if (actions.length === 0) return null;

      return {
        permission: screen.permission,
        actions: actions.includes('view') ? actions : ['view', ...actions],
      } satisfies PermissaoTela;
    })
    .filter((rule): rule is PermissaoTela => !!rule);

  if (normalizedRules.length > 0) {
    return normalizedRules.sort((a, b) =>
      screens.findIndex((screen) => screen.permission === a.permission) -
      screens.findIndex((screen) => screen.permission === b.permission)
    );
  }

  const legacy = (legacyPermissions ?? [])
    .filter((permission): permission is AppScreen['permission'] =>
      screens.some((screen) => screen.permission === permission)
    )
    .map((permission) => ({
      permission,
      actions: getDefaultActionsForRole(rolePadrao),
    }));

  return legacy.sort((a, b) =>
    screens.findIndex((screen) => screen.permission === a.permission) -
    screens.findIndex((screen) => screen.permission === b.permission)
  );
};

export const rulesToPermissions = (rules: PermissaoTela[]) =>
  Array.from(new Set(rules.map((rule) => rule.permission)));

export const getRuleForPermission = (
  rules: PermissaoTela[],
  permission: AppScreen['permission']
) => rules.find((rule) => rule.permission === permission);

export const getRuleActions = (
  rules: PermissaoTela[],
  permission: AppScreen['permission']
) => getRuleForPermission(rules, permission)?.actions ?? [];

export const hasRuleAction = (
  rules: PermissaoTela[],
  permission: AppScreen['permission'],
  action: PermissionAction
) => getRuleActions(rules, permission).includes(action);

export const getHighestRole = (
  currentRole: PermissionPresetRole | undefined,
  nextRole: PermissionPresetRole
) => {
  if (!currentRole) return nextRole;
  return ROLE_PRIORITY[nextRole] > ROLE_PRIORITY[currentRole] ? nextRole : currentRole;
};

export const buildUserPermissionAccess = (
  perfisAcesso: PermissaoAcesso[],
  overrides: PermissaoUsuarioVinculada[] = [],
  screens: AppScreen[] = DEFAULT_APP_SCREENS
) => {
  const actionsByPermission = new Map<AppScreen['permission'], Set<PermissionAction>>();
  const rolesByPermission = new Map<AppScreen['permission'], PermissionPresetRole>();
  const overrideMap = new Map(overrides.map((override) => [override.permissaoId, override]));

  perfisAcesso.forEach((perfilAcesso) => {
    const override = perfilAcesso.id ? overrideMap.get(perfilAcesso.id) : undefined;
    const rolePadrao = override?.rolePadrao ?? perfilAcesso.rolePadrao;
    const rules = normalizePermissionRules(
      override?.regrasTelas ?? perfilAcesso.regrasTelas,
      override?.permissoes ?? perfilAcesso.permissoes,
      rolePadrao,
      screens
    );

    rules.forEach((rule) => {
      const currentActions = actionsByPermission.get(rule.permission) ?? new Set<PermissionAction>();
      rule.actions.forEach((action) => currentActions.add(action));
      actionsByPermission.set(rule.permission, currentActions);
      rolesByPermission.set(
        rule.permission,
        getHighestRole(rolesByPermission.get(rule.permission), rolePadrao)
      );
    });
  });

  const permissionActions = Object.fromEntries(
    Array.from(actionsByPermission.entries()).map(([permission, actions]) => [
      permission,
      dedupeActions(Array.from(actions)),
    ])
  ) as Partial<Record<AppScreen['permission'], PermissionAction[]>>;

  const permissions = Object.entries(permissionActions)
    .filter(([, actions]) => actions.includes('view'))
    .map(([permission]) => permission as AppScreen['permission']);

  const viewOnlyPermissions = Object.entries(permissionActions)
    .filter(
      ([, actions]) =>
        actions.includes('view') &&
        !actions.includes('create') &&
        !actions.includes('edit') &&
        !actions.includes('delete')
    )
    .map(([permission]) => permission as AppScreen['permission']);

  const screenRoles = Object.fromEntries(
    Array.from(rolesByPermission.entries())
  ) as Partial<Record<AppScreen['permission'], PermissionPresetRole>>;

  return {
    permissionActions,
    permissions,
    screenRoles,
    viewOnlyPermissions,
  };
};

export const profileMatchesEmployee = (
  profile: PermissaoAcesso,
  employeeData: {
    funcionarioId?: string | null;
    setor?: string | null;
    funcao?: string | null;
    cargo?: string | null;
    empresaId?: string | null;
    empresaNome?: string | null;
  }
) => {
  const regrasEscopo = normalizeScopeRules(profile.regrasEscopo);
  const normalizedSector = normalizeAccessValue(employeeData.setor);
  const normalizedFunction = normalizeAccessValue(employeeData.funcao);
  const normalizedRole = normalizeAccessValue(employeeData.cargo);
  const normalizedCompanyName = normalizeAccessValue(employeeData.empresaNome);

  return (
    regrasEscopo.some((rule) => scopeRuleMatchesEmployee(rule, employeeData)) ||
    (!!employeeData.funcionarioId &&
      (profile.funcionariosIds ?? []).includes(employeeData.funcionarioId)) ||
    (!!normalizedSector &&
      (profile.setores ?? []).some(
        (profileSector) => normalizeAccessValue(profileSector) === normalizedSector
      )) ||
    (!!normalizedFunction &&
      (profile.funcoes ?? []).some(
        (profileFunction) => normalizeAccessValue(profileFunction) === normalizedFunction
      )) ||
    (!!normalizedRole &&
      (profile.cargos ?? []).some(
        (profileRole) => normalizeAccessValue(profileRole) === normalizedRole
      )) ||
    (!!employeeData.empresaId &&
      (profile.empresasIds ?? []).includes(employeeData.empresaId)) ||
    (!!normalizedCompanyName &&
      (profile.empresasNomes ?? []).some(
        (profileCompany) => normalizeAccessValue(profileCompany) === normalizedCompanyName
      ))
  );
};

export const resolveProfilePermissions = (
  profile: PermissaoAcesso,
  screens: AppScreen[] = DEFAULT_APP_SCREENS,
  presetConfigs: PermissionPresetConfig[] = DEFAULT_PERMISSION_PRESET_CONFIGS
) =>
  resolvePermissionPresetPermissions(
    profile.rolePadrao,
    rulesToPermissions(
      normalizePermissionRules(profile.regrasTelas, profile.permissoes, profile.rolePadrao, screens)
    ),
    screens,
    presetConfigs
  );
