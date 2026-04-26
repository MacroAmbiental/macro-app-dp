import { AppPermission } from '../config/accessControl';
import { useUser } from '../contexts/UserContext';

export const usePermissionMode = (permission: AppPermission) => {
  const { user } = useUser();
  const isViewOnly = user?.viewOnlyPermissions.includes(permission) ?? false;

  return {
    isViewOnly,
    canEdit: !isViewOnly,
  };
};
