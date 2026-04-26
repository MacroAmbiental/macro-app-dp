import { AppPermission, PermissionPresetRole } from '../config/accessControl';

export interface PermissaoAcesso {
  id?: string;
  nome: string;
  rolePadrao: PermissionPresetRole;
  permissoes: AppPermission[];
  setores: string[];
  funcoes: string[];
  cargos: string[];
  empresasIds: string[];
  funcionariosIds: string[];
  empresasNomes?: string[];
  funcionariosNomes?: string[];
}
