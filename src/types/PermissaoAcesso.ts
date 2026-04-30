import { AppPermission, PermissionPresetRole } from '../config/accessControl';

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete';

export interface PermissaoTela {
  permission: AppPermission;
  actions: PermissionAction[];
}

export interface RegraEscopoPermissao {
  setor?: string | null;
  funcao?: string | null;
  cargo?: string | null;
  empresaId?: string | null;
  empresaNome?: string | null;
  funcionarioId?: string | null;
  funcionarioNome?: string | null;
}

export interface PermissaoAcesso {
  id?: string;
  nome: string;
  rolePadrao: PermissionPresetRole;
  permissoes: AppPermission[];
  regrasTelas?: PermissaoTela[];
  regrasEscopo?: RegraEscopoPermissao[];
  setores: string[];
  funcoes: string[];
  cargos: string[];
  empresasIds: string[];
  funcionariosIds: string[];
  empresasNomes?: string[];
  funcionariosNomes?: string[];
}
