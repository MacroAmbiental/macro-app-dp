/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  readonly VITE_FIREBASE_MEASUREMENT_ID?: string;
  readonly VITE_FIREBASE_ADMIN_APP_NAME?: string;
  readonly VITE_BOOTSTRAP_ADMIN_EMAIL?: string;
  readonly VITE_LOGIN_ALIAS_DOMAINS?: string;
  readonly VITE_MIN_PASSWORD_LENGTH?: string;
  readonly VITE_MOBILE_BREAKPOINT?: string;
  readonly VITE_SIDEBAR_WIDTH?: string;
  readonly VITE_HEADER_HEIGHT?: string;
  readonly VITE_CONTENT_MAX_WIDTH?: string;
  readonly VITE_APP_BRAND_SHORT_NAME?: string;
  readonly VITE_APP_BRAND_FULL_NAME?: string;
  readonly VITE_APP_SERVICES_LABEL?: string;
  readonly VITE_APP_DEFAULT_COMPANY_NAME?: string;
  readonly VITE_APP_BOOTSTRAP_DEPARTMENT_NAME?: string;
  readonly VITE_LOGOUT_CONFIRM_TITLE?: string;
  readonly VITE_LOGOUT_CONFIRM_BUTTON?: string;
  readonly VITE_LOGOUT_CANCEL_BUTTON?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
