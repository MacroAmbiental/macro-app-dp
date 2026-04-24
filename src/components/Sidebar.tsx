import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  FaBuilding,
  FaClipboardCheck,
  FaHome,
  FaSignOutAlt,
  FaTools,
  FaTruck,
  FaUsers,
} from 'react-icons/fa';
import Swal from 'sweetalert2';
import { appConfig, appTheme, layoutTokens } from '../config/appConfig';
import { useUser } from '../contexts/UserContext';
import { getSidebarScreens, getRoleLabel } from '../config/accessControl';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const iconMap = {
  home: FaHome,
  building: FaBuilding,
  users: FaUsers,
  truck: FaTruck,
  settings: FaTools,
  checklist: FaClipboardCheck,
  clipboard: FaClipboardCheck,
};

const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const [viewportHeight, setViewportHeight] = useState(window.innerHeight);
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, user } = useUser();

  useEffect(() => {
    const handleResize = () => setViewportHeight(window.innerHeight);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleLinkClick = () => {
    if (window.innerWidth < appConfig.layout.mobileBreakpoint) onClose();
  };

  const handleLogout = () => {
    Swal.fire({
      title: appConfig.text.logoutTitle,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: appConfig.text.logoutConfirmText,
      cancelButtonText: appConfig.text.logoutCancelText,
      confirmButtonColor: appTheme.colors.dangerConfirm,
      cancelButtonColor: appTheme.colors.infoConfirm,
    }).then((result) => {
      if (result.isConfirmed) {
        logout();
        navigate('/login');
      }
    });
  };

  const linkStyle = (path: string) => ({
    display: 'flex',
    alignItems: 'center',
    padding: '0.75rem 1rem',
    color: location.pathname.startsWith(path)
      ? appTheme.colors.white
      : appTheme.colors.primaryMuted,
    backgroundColor: location.pathname.startsWith(path)
      ? appTheme.colors.primaryAccent
      : 'transparent',
    textDecoration: 'none',
    borderRadius: appTheme.radius.md,
    marginBottom: '1rem',
    transition: '0.2s',
  });

  const sidebarScreens = getSidebarScreens(
    user?.permissions ?? [],
    'private',
    user?.role
  );

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: isOpen ? 0 : `-${layoutTokens.sidebarWidthPx}`,
        width: layoutTokens.sidebarWidthPx,
        height: `${viewportHeight}px`,
        backgroundColor: appTheme.colors.primarySolid,
        color: appTheme.colors.white,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        transition: 'left 0.4s ease-in-out',
        zIndex: 999,
      }}
    >
      <div>
        <div style={{ textAlign: 'center', padding: '1rem' }}>
          <span style={{ color: appTheme.colors.warning }}>
            {appConfig.brand.shortName}
          </span>
          <br />
          <span style={{ color: appTheme.colors.warning }}>
            {appConfig.brand.fullName.replace(`${appConfig.brand.shortName} `, '')}
          </span>
          <div
            style={{
              color: appTheme.colors.primaryContrast,
              fontSize: '0.85rem',
              marginTop: '0.75rem',
            }}
          >
            {getRoleLabel(user?.role)}
          </div>
        </div>

        <nav style={{ padding: '0 1rem' }}>
          {sidebarScreens.map((screen) => {
            const Icon = iconMap[screen.icon];

            return (
              <Link
                key={screen.permission}
                to={screen.path}
                onClick={handleLinkClick}
                style={linkStyle(screen.path)}
              >
                <Icon style={{ marginRight: 10 }} /> {screen.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div style={{ padding: '1rem' }}>
        <button
          onClick={handleLogout}
          style={{
            width: '100%',
            backgroundColor: appTheme.colors.danger,
            color: appTheme.colors.white,
            padding: '10px',
            fontWeight: 'bold',
            border: 'none',
            borderRadius: appTheme.radius.md,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <FaSignOutAlt style={{ marginRight: '8px' }} /> Sair
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
