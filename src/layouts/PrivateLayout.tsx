// src/layouts/PrivateLayout.tsx
import React, { useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { appConfig, appTheme, layoutTokens } from '../config/appConfig';
import { useAccessCatalog } from '../contexts/AccessCatalogContext';
import { useUser } from '../contexts/UserContext';
import { getAccessLabel } from '../config/accessControl';

const PrivateLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(
    window.innerWidth >= appConfig.layout.mobileBreakpoint
  );
  const [isMobile, setIsMobile] = useState(
    window.innerWidth < appConfig.layout.mobileBreakpoint
  );
  const { screens } = useAccessCatalog();
  const { user } = useUser();

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < appConfig.layout.mobileBreakpoint;
      setIsMobile(mobile);
      if (!mobile) {
        setSidebarOpen(true);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    document.body.style.overflow = sidebarOpen && isMobile ? 'hidden' : 'auto';
  }, [sidebarOpen, isMobile]);

  const handleMainClick = () => {
    if (sidebarOpen && isMobile) {
      setSidebarOpen(false);
    }
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', position: 'relative' }}>

      {/* Sidebar */}
      {/* <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} /> */}
      <div className="no-print">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      </div>



      {/* Overlay blur */}
      {isMobile && sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="overlay-blur no-print"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.4)',
            backdropFilter: 'blur(4px)',
            zIndex: 998,
          }}
        />
      )}

      {/* Conteúdo */}
      <div
        onClick={handleMainClick}
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          marginLeft: !isMobile ? layoutTokens.sidebarWidthPx : '0',
          transition: 'margin-left 0.4s ease-in-out',
        }}
      >
        {/* Header fixo (TARJA AZUL) */}
        <header
          className="no-print"
          style={{
            position: 'fixed',
            top: 0,
            left: !isMobile ? layoutTokens.sidebarWidthPx : '0',
            width: !isMobile ? layoutTokens.desktopContentWidth : '100%',
            backgroundColor: appTheme.colors.primarySolid,
            color: appTheme.colors.white,
            padding: '1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            zIndex: 1000,
            transition: 'left 0.3s ease, width 0.3s ease',
          }}
        >
          {isMobile && (
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              style={{
                fontSize: '2rem',
                background: 'none',
                border: 'none',
                color: appTheme.colors.white,
                cursor: 'pointer',
                transition: 'transform 0.4s ease',
                transform: sidebarOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              }}
            >
              {sidebarOpen ? '✖️' : '☰'}
            </button>
          )}
          <span style={{ fontWeight: 'bold' }}>
            {`Painel ${getAccessLabel(user?.permissions ?? [], screens)}`}
          </span>
        </header>

        {/* Main */}
        <main
          style={{
            flex: 1,
            padding: '1rem',
            paddingTop: '80px',
            minWidth: '0',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'flex-start',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: layoutTokens.contentMaxWidthPx,
              padding:
                window.innerWidth < appConfig.layout.mobileBreakpoint
                  ? '0.25rem'
                  : '2rem',
              backgroundColor: appTheme.colors.white,
              borderRadius: appTheme.radius.lg,
              boxShadow: appTheme.shadows.lg,
            }}
          >
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default PrivateLayout;
