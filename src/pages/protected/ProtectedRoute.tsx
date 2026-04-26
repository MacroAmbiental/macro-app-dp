import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAccessCatalog } from '../../contexts/AccessCatalogContext';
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
  const { screens } = useAccessCatalog();
  const { user, logout } = useUser();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!user.ativo) {
    return <Navigate to="/login" replace />;
  }

  if (user.semPermissaoVinculada) {
    return (
      <div
        className="d-flex justify-content-center align-items-center"
        style={{ minHeight: '100vh', padding: '24px' }}
      >
        <div
          className="card shadow-sm border-0"
          style={{ maxWidth: 560, width: '100%' }}
        >
          <div className="card-body p-4 p-md-5 text-center">
            <h1 className="h4 text-primary mb-3">Acesso não liberado</h1>
            <p className="text-muted mb-4">
              Desculpe, mas você não tem permissão vinculada. Entre em contato com o
              seu superior.
            </p>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={logout}
            >
              Sair
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (area) {
    const hasAreaAccess = user.permissions.some((permission) => {
      const screen = getAppScreenByPermission(permission, screens);
      return screen?.area === area;
    });

    if (!hasAreaAccess) {
      return <Navigate to={getDefaultRoute(user.permissions, screens)} replace />;
    }
  }

  if (requiredPermission && !user.permissions.includes(requiredPermission)) {
    return <Navigate to={getDefaultRoute(user.permissions, screens)} replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
