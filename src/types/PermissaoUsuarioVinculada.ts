import { AppPermission, PermissionPresetRole } from '../config/accessControl';

export interface PermissaoUsuarioVinculada {
  permissaoId: string;
  nome: string;
  rolePadrao: PermissionPresetRole;
  permissoes: AppPermission[];
}
