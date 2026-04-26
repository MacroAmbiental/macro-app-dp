import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FaSignOutAlt } from 'react-icons/fa';
import { FiCalendar, FiClock, FiHome } from 'react-icons/fi';
import Swal from 'sweetalert2';
import { appConfig, appTheme, layoutTokens } from '../config/appConfig';
import { useAccessCatalog } from '../contexts/AccessCatalogContext';
import { useUser } from '../contexts/UserContext';
import { getSidebarScreens } from '../config/accessControl';

interface PublicSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const iconMap = {
  home: FiHome,
  checklist: FiCalendar,
  clipboard: FiClock,
};

const PublicSidebar: React.FC<PublicSidebarProps> = ({ isOpen, onClose }) => {
  const [viewportHeight, setViewportHeight] = useState(window.innerHeight);
  const location = useLocation();
  const navigate = useNavigate();
  const { screens } = useAccessCatalog();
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
        navigate('/');
      }
    });
  };

  const linkStyle = (path: string) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 20px',
    textDecoration: 'none',
    color:
      location.pathname === path
        ? appTheme.colors.white
        : appTheme.colors.primaryLightText,
    backgroundColor: location.pathname === path ? 'rgba(0, 0, 0, 0.2)' : 'transparent',
    fontWeight: 500,
    transition: 'all 0.2s',
    borderRadius: '8px',
  });

  const publicSidebarStyle: React.CSSProperties = {
    position: 'fixed',
    top: 0,
    left: isOpen ? 0 : `-${layoutTokens.sidebarWidthPx}`,
    width: layoutTokens.sidebarWidthPx,
    height: `${viewportHeight}px`,
    backgroundColor: appTheme.colors.primary,
    color: appTheme.colors.white,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    transition: 'left 0.4s ease-in-out',
    zIndex: 999,
    overflow: 'hidden',
  };

  const sidebarScreens = getSidebarScreens(user?.permissions ?? [], 'public', undefined, screens);

  return (
    <aside style={publicSidebarStyle}>
      <nav style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '20px' }}>
        <div
          style={{
            textAlign: 'center',
            padding: '1rem',
            fontSize: '1.2rem',
            fontWeight: 'bold',
          }}
        >
          <span style={{ color: appTheme.colors.warning }}>
            {appConfig.brand.shortName}
          </span>
          <br />
          <span style={{ color: appTheme.colors.warning }}>
            {appConfig.brand.fullName.replace(`${appConfig.brand.shortName} `, '')}
          </span>
        </div>

        {sidebarScreens.map((screen) => {
          const Icon = iconMap[screen.icon as keyof typeof iconMap] ?? FiHome;

          return (
            <Link
              key={screen.permission}
              to={screen.path}
              style={linkStyle(screen.path)}
              onClick={handleLinkClick}
            >
              <Icon /> {screen.label}
            </Link>
          );
        })}
      </nav>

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
    </aside>
  );
};

export default PublicSidebar;
