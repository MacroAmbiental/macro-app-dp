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
import { useAccessCatalog } from '../contexts/AccessCatalogContext';
import { useUser } from '../contexts/UserContext';
import { getAccessLabel, getSidebarScreens } from '../config/accessControl';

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

const permissoesSubitens = [
  {
    key: 'permissoes-cadastradas',
    label: 'Permissoes cadastradas',
    path: '/admin/permissoes/cadastradas',
  },
  {
    key: 'permissoes-vinculos',
    label: 'Vinculo de permissoes',
    path: '/admin/permissoes/vinculos',
  },
];

const requisicoesSubitensBase = [
  {
    key: 'requisicoes-campo',
    label: 'Campo',
    path: '/admin/requisicoes/campo',
    permission: 'respostas_checklist',
  },
  {
    key: 'requisicoes-administrativo',
    label: 'Administrativo',
    path: '/admin/requisicoes/administrativo',
    permission: 'requisicoes_funcionarios',
  },
] as const;

const getSidebarLabel = (permission: string, label: string) => {
  if (permission === 'funcoes') return 'Funcoes e Cargos';
  return label;
};

const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const [viewportHeight, setViewportHeight] = useState(window.innerHeight);
  const [submenuPermissoesAberto, setSubmenuPermissoesAberto] = useState(false);
  const [submenuRequisicoesAberto, setSubmenuRequisicoesAberto] = useState(false);
  const [isMobile, setIsMobile] = useState(
    window.innerWidth < appConfig.layout.mobileBreakpoint
  );
  const location = useLocation();
  const navigate = useNavigate();
  const { screens } = useAccessCatalog();
  const { logout, user } = useUser();

  useEffect(() => {
    const handleResize = () => {
      setViewportHeight(window.innerHeight);
      setIsMobile(window.innerWidth < appConfig.layout.mobileBreakpoint);
    };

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

  const subLinkStyle = (path: string) => ({
    display: 'block',
    padding: '0.7rem 0.9rem',
    color: location.pathname.startsWith(path)
      ? appTheme.colors.white
      : appTheme.colors.primaryMuted,
    backgroundColor: location.pathname.startsWith(path)
      ? 'rgba(255,255,255,0.12)'
      : 'transparent',
    textDecoration: 'none',
    borderRadius: appTheme.radius.md,
    transition: '0.2s',
    whiteSpace: 'normal' as const,
    lineHeight: 1.2,
  });

  const sidebarScreens = getSidebarScreens(
    user?.permissions ?? [],
    'private',
    user?.role,
    screens
  );
  const sidebarScreensSemAgrupados = sidebarScreens.filter(
    (screen) =>
      !['respostas_checklist', 'requisicoes_funcionarios'].includes(screen.permission)
  );
  const requisicoesSubitens = requisicoesSubitensBase.filter(
    (subitem) => user?.permissions.includes(subitem.permission) ?? false
  );

  const renderSubmenu = ({
    id,
    label,
    path,
    icon: Icon,
    isOpen,
    setOpen,
    items,
  }: {
    id: string;
    label: string;
    path: string;
    icon: React.ComponentType<{ style?: React.CSSProperties }>;
    isOpen: boolean;
    setOpen: React.Dispatch<React.SetStateAction<boolean>>;
    items: Array<{ key: string; label: string; path: string }>;
  }) => {
    const submenuVisivel = !isMobile && isOpen;

    return (
      <div
        key={id}
        style={{ position: 'relative' }}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
      >
        <Link to={path} onClick={handleLinkClick} style={linkStyle(path)}>
          <Icon style={{ marginRight: 10, flexShrink: 0 }} />
          <span style={{ whiteSpace: 'normal', lineHeight: 1.2, flex: 1 }}>
            {label}
          </span>
          <span
            style={{
              marginLeft: 8,
              fontSize: '0.78rem',
              opacity: submenuVisivel ? 1 : 0.7,
              transform: submenuVisivel ? 'rotate(90deg)' : 'rotate(0deg)',
              transition: 'transform 0.22s ease, opacity 0.22s ease',
            }}
          >
            ▶
          </span>
        </Link>

        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 'calc(100% + 8px)',
            width: '220px',
            backgroundColor: appTheme.colors.primarySolid,
            borderRadius: appTheme.radius.md,
            padding: '0.5rem',
            boxShadow: appTheme.shadows.md,
            border: '1px solid rgba(255,255,255,0.08)',
            opacity: submenuVisivel ? 1 : 0,
            pointerEvents: submenuVisivel ? 'auto' : 'none',
            transform: submenuVisivel ? 'translateX(0)' : 'translateX(-6px)',
            transition: '0.2s',
            zIndex: 1001,
          }}
        >
          {items.map((subitem) => (
            <Link
              key={subitem.key}
              to={subitem.path}
              onClick={handleLinkClick}
              style={subLinkStyle(subitem.path)}
            >
              {subitem.label}
            </Link>
          ))}
        </div>
      </div>
    );
  };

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
            {getAccessLabel(user?.permissions ?? [], screens)}
          </div>
        </div>

        <nav style={{ padding: '0 1rem' }}>
          {sidebarScreensSemAgrupados.map((screen) => {
            const Icon = iconMap[screen.icon];
            const label = getSidebarLabel(screen.permission, screen.label);

            if (screen.permission !== 'permissoes') {
              return (
                <Link
                  key={screen.permission}
                  to={screen.path}
                  onClick={handleLinkClick}
                  style={linkStyle(screen.path)}
                >
                  <Icon style={{ marginRight: 10, flexShrink: 0 }} />
                  <span style={{ whiteSpace: 'normal', lineHeight: 1.2 }}>{label}</span>
                </Link>
              );
            }

            return renderSubmenu({
              id: screen.permission,
              label,
              path: '/admin/permissoes/cadastradas',
              icon: Icon,
              isOpen: submenuPermissoesAberto,
              setOpen: setSubmenuPermissoesAberto,
              items: permissoesSubitens,
            });
          })}

          {requisicoesSubitens.length > 0
            ? renderSubmenu({
                id: 'requisicoes',
                label: 'Requerimentos',
                path: requisicoesSubitens[0].path,
                icon: FaTruck,
                isOpen: submenuRequisicoesAberto,
                setOpen: setSubmenuRequisicoesAberto,
                items: requisicoesSubitens.map((subitem) => ({
                  key: subitem.key,
                  label: subitem.label,
                  path: subitem.path,
                })),
              })
            : null}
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
