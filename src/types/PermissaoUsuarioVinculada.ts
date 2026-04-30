import { AppPermission, PermissionPresetRole } from '../config/accessControl';
import { PermissaoTela } from './PermissaoAcesso';

export interface PermissaoUsuarioVinculada {
  permissaoId: string;
  nome: string;
  rolePadrao: PermissionPresetRole;
  permissoes: AppPermission[];
  regrasTelas?: PermissaoTela[];
}
