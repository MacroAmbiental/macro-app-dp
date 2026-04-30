import { AppPermission } from '../config/accessControl';
import { useUser } from '../contexts/UserContext';

export const usePermissionMode = (permission: AppPermission) => {
  const { user } = useUser();
  const actions = user?.permissionActions?.[permission] ?? [];
  const canView =
    actions.includes('view') || user?.permissions.includes(permission) || false;
  const canCreate = actions.includes('create');
  const canUpdate = actions.includes('edit');
  const canDelete = actions.includes('delete');
  const canEdit = canCreate || canUpdate || canDelete;
  const isViewOnly = canView && !canEdit;

  return {
    canView,
    canCreate,
    canUpdate,
    canDelete,
    isViewOnly,
    canEdit,
  };
};
