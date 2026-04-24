import React from 'react';
import { Navigate } from 'react-router-dom';
import { useUser } from '../../contexts/UserContext';
import {
  AppPermission,
  getDefaultRoute,
  getAppScreenByPermission,
} from '../../config/accessControl';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredPermission?: AppPermission;
  area?: 'private' | 'public';
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requiredPermission,
  area,
}) => {
  const { user } = useUser();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!user.ativo) {
    return <Navigate to="/login" replace />;
  }

  if (area) {
    const hasAreaAccess = user.permissions.some((permission) => {
      const screen = getAppScreenByPermission(permission);
      return screen?.area === area;
    });

    if (!hasAreaAccess) {
      return <Navigate to={getDefaultRoute(user.permissions)} replace />;
    }
  }

  if (requiredPermission && !user.permissions.includes(requiredPermission)) {
    return <Navigate to={getDefaultRoute(user.permissions)} replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
