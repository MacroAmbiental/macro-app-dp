import {
  AppScreen,
  DEFAULT_APP_SCREENS,
  DEFAULT_PERMISSION_PRESET_CONFIGS,
  PermissionPresetConfig,
  resolvePermissionPresetPermissions,
} from '../config/accessControl';
import { PermissaoAcesso } from '../types/PermissaoAcesso';

export const normalizeAccessValue = (value?: string | null) =>
  (value || '').replace(/\s+/g, ' ').trim().toLocaleLowerCase('pt-BR');

export const normalizeSectorName = normalizeAccessValue;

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
  const normalizedSector = normalizeAccessValue(employeeData.setor);
  const normalizedFunction = normalizeAccessValue(employeeData.funcao);
  const normalizedRole = normalizeAccessValue(employeeData.cargo);
  const normalizedCompanyName = normalizeAccessValue(employeeData.empresaNome);

  return (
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
    profile.permissoes,
    screens,
    presetConfigs
  );
