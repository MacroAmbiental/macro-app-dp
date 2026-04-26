const parseNumber = (value: string | undefined, fallback: number) => {
  const parsedValue = Number(value);
  return Number.isFinite(parsedValue) ? parsedValue : fallback;
};

const parseList = (value: string | undefined, fallback: string[]) => {
  const parsedValues = (value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  return parsedValues.length > 0 ? parsedValues : fallback;
};

export const appTheme = {
  colors: {
    white: '#FFFFFF',
    primary: '#0D47A1E6',
    primarySolid: '#0b1d40',
    primaryContrast: '#c2d2ff',
    primaryMuted: '#e3e3e3',
    primaryLightText: '#e3f2fd',
    primaryAccent: '#0d6efd',
    warning: '#ffc107',
    danger: '#dc3545',
    dangerConfirm: '#d33',
    infoConfirm: '#3085d6',
    loginBackground: '#EAF0F6',
    pageBackground: '#f4f6f8',
    appBackground: '#F5F5F5',
    text: '#333',
    black: '#000',
  },
  shadows: {
    sm: '0 2px 8px rgba(0,0,0,0.1)',
    md: '0 4px 12px rgba(0, 0, 0, 0.1)',
    lg: '0 0 10px rgba(0, 0, 0, 0.1)',
    modal: '0 4px 20px rgba(0,0,0,0.2)',
  },
  radius: {
    md: '8px',
    lg: '12px',
    xl: '15px',
    pill: '20px',
  },
} as const;

export const appConfig = {
  brand: {
    shortName: import.meta.env.VITE_APP_BRAND_SHORT_NAME || 'Macro',
    fullName: import.meta.env.VITE_APP_BRAND_FULL_NAME || 'Macro Ambiental',
    servicesLabel:
      import.meta.env.VITE_APP_SERVICES_LABEL || 'Serviços Macro Ambiental',
    defaultCompanyName:
      import.meta.env.VITE_APP_DEFAULT_COMPANY_NAME || 'Macro Ambiental',
    bootstrapDepartmentName:
      import.meta.env.VITE_APP_BOOTSTRAP_DEPARTMENT_NAME || 'Departamento Pessoal',
  },
  auth: {
    bootstrapAdminEmail:
      import.meta.env.VITE_BOOTSTRAP_ADMIN_EMAIL || 'dp@gmail.com',
    systemAdminEmails: parseList(import.meta.env.VITE_SYSTEM_ADMIN_EMAILS, [
      import.meta.env.VITE_BOOTSTRAP_ADMIN_EMAIL || 'dp@gmail.com',
      'ester.dp@gmail.com',
    ]).map((email) => email.toLowerCase()),
    loginAliasDomains: parseList(import.meta.env.VITE_LOGIN_ALIAS_DOMAINS, [
      'gmail.com',
      'hotmail.com',
      'outlook.com',
      'yahoo.com',
    ]),
    minPasswordLength: parseNumber(import.meta.env.VITE_MIN_PASSWORD_LENGTH, 6),
    adminAppName: import.meta.env.VITE_FIREBASE_ADMIN_APP_NAME || 'adminApp',
  },
  layout: {
    mobileBreakpoint: parseNumber(import.meta.env.VITE_MOBILE_BREAKPOINT, 768),
    sidebarWidth: parseNumber(import.meta.env.VITE_SIDEBAR_WIDTH, 250),
    headerHeight: parseNumber(import.meta.env.VITE_HEADER_HEIGHT, 64),
    contentMaxWidth: parseNumber(import.meta.env.VITE_CONTENT_MAX_WIDTH, 1200),
  },
  text: {
    logoutTitle:
      import.meta.env.VITE_LOGOUT_CONFIRM_TITLE ||
      'Tem certeza que deseja sair?',
    logoutConfirmText:
      import.meta.env.VITE_LOGOUT_CONFIRM_BUTTON || 'Sim, sair',
    logoutCancelText:
      import.meta.env.VITE_LOGOUT_CANCEL_BUTTON || 'Cancelar',
  },
} as const;

export const layoutTokens = {
  sidebarWidthPx: `${appConfig.layout.sidebarWidth}px`,
  contentMaxWidthPx: `${appConfig.layout.contentMaxWidth}px`,
  headerHeightPx: `${appConfig.layout.headerHeight}px`,
  desktopContentWidth: `calc(100% - ${appConfig.layout.sidebarWidth}px)`,
} as const;
