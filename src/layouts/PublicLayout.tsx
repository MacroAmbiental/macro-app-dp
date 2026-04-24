import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import PublicSidebar from '../components/PublicSidebar';
import { appConfig, appTheme, layoutTokens } from '../config/appConfig';

const PublicLayout: React.FC = () => {
  const [isMobile, setIsMobile] = useState(
    window.innerWidth < appConfig.layout.mobileBreakpoint
  );
  const [sidebarOpen, setSidebarOpen] = useState(
    window.innerWidth >= appConfig.layout.mobileBreakpoint
  );

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < appConfig.layout.mobileBreakpoint;
      setIsMobile(mobile);
      setSidebarOpen(!mobile);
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
      <PublicSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {isMobile && sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.4)',
            zIndex: 998,
          }}
        />
      )}

      <div
        onClick={handleMainClick}
        style={{
          flex: 1,
          marginLeft: !isMobile ? layoutTokens.sidebarWidthPx : '0',
          transition: 'margin-left 0.3s ease',
        }}
      >
        <header
          style={{
            height: layoutTokens.headerHeightPx,
            backgroundColor: appTheme.colors.primary,
            color: appTheme.colors.white,
            display: 'flex',
            alignItems: 'center',
            padding: '0 1rem',
            position: 'fixed',
            top: 0,
            left: !isMobile ? layoutTokens.sidebarWidthPx : '0',
            right: 0,
            zIndex: 1000,
            justifyContent: 'space-between',
            transition: 'left 0.3s ease',
          }}
        >
          {isMobile && (
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              style={{
                background: 'none',
                border: 'none',
                color: appTheme.colors.white,
                fontSize: '1.5rem',
                cursor: 'pointer',
              }}
            >
              ☰
            </button>
          )}
          <strong>{appConfig.brand.servicesLabel}</strong>
        </header>

        <main
          style={{
            padding: '80px 1rem 2rem',
            backgroundColor: appTheme.colors.pageBackground,
            minHeight: '100vh',
          }}
        >
          <div
            style={{
              maxWidth: layoutTokens.contentMaxWidthPx,
              margin: '0 auto',
              background: appTheme.colors.white,
              padding: '2rem',
              borderRadius: appTheme.radius.lg,
              boxShadow: appTheme.shadows.sm,
            }}
          >
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default PublicLayout;
