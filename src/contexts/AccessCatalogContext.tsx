import React, { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
import {
  AppScreen,
  DEFAULT_APP_SCREENS,
  DEFAULT_PERMISSION_PRESET_CONFIGS,
  PermissionPresetConfig,
  PermissionPresetRole,
  UserRole,
  isAppPermission,
} from '../config/accessControl';
import { firestoreCollections } from '../config/firestoreCollections';
import { db } from '../firebaseConfig';

interface AccessCatalogContextType {
  loading: boolean;
  presetConfigs: PermissionPresetConfig[];
  screens: AppScreen[];
  reload: () => Promise<void>;
}

interface AccessScreenDocument {
  area?: AppScreen['area'];
  hiddenForRoles?: UserRole[];
  icon?: AppScreen['icon'];
  label?: string;
  path?: string;
  permission?: string;
  showInDashboard?: boolean;
  showInSidebar?: boolean;
}

interface AccessPresetDocument {
  description?: string;
  label?: string;
  permissions?: string[];
  role?: string;
}

const AccessCatalogContext = createContext<AccessCatalogContextType | undefined>(undefined);

const DEFAULT_SCREEN_MAP = new Map(
  DEFAULT_APP_SCREENS.map((screen) => [screen.permission, screen])
);
const DEFAULT_PRESET_MAP = new Map(
  DEFAULT_PERMISSION_PRESET_CONFIGS.map((preset) => [preset.role, preset])
);

const normalizeScreenDocument = (
  id: string,
  data: AccessScreenDocument
): AppScreen | null => {
  const fallback = DEFAULT_SCREEN_MAP.get(id as AppScreen['permission']);
  const permission = data.permission ?? id;

  if (!isAppPermission(permission, DEFAULT_APP_SCREENS)) {
    return null;
  }

  if (!data.label || !data.path || !data.icon || !data.area) {
    return fallback ?? null;
  }

  return {
    permission,
    label: data.label,
    path: data.path,
    icon: data.icon,
    area: data.area,
    showInSidebar: data.showInSidebar !== false,
    showInDashboard: !!data.showInDashboard,
    hiddenForRoles: data.hiddenForRoles ?? [],
  };
};

const normalizePresetDocument = (
  id: string,
  data: AccessPresetDocument
): PermissionPresetConfig | null => {
  const fallback = DEFAULT_PRESET_MAP.get(id as PermissionPresetRole);
  const role = (data.role ?? id) as PermissionPresetRole;

  if (!DEFAULT_PRESET_MAP.has(role)) {
    return null;
  }

  if (!data.label || !data.description) {
    return fallback ?? null;
  }

  const permissions = (data.permissions ?? []).filter((permission) =>
    isAppPermission(permission, DEFAULT_APP_SCREENS)
  );

  return {
    role,
    label: data.label,
    description: data.description,
    permissions: permissions.length > 0 ? permissions : fallback?.permissions ?? [],
  };
};

const seedAccessCatalog = async () => {
  await Promise.all([
    ...DEFAULT_APP_SCREENS.map((screen) =>
      setDoc(doc(db, firestoreCollections.acessoTelas, screen.permission), screen, {
        merge: true,
      })
    ),
    ...DEFAULT_PERMISSION_PRESET_CONFIGS.map((preset) =>
      setDoc(
        doc(db, firestoreCollections.acessoPerfisPadrao, preset.role),
        preset,
        { merge: true }
      )
    ),
  ]);
};

export const AccessCatalogProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [screens, setScreens] = useState<AppScreen[]>(DEFAULT_APP_SCREENS);
  const [presetConfigs, setPresetConfigs] = useState<PermissionPresetConfig[]>(
    DEFAULT_PERMISSION_PRESET_CONFIGS
  );
  const [loading, setLoading] = useState(true);

  const reload = async () => {
    setLoading(true);

    try {
      let [screensSnapshot, presetsSnapshot] = await Promise.all([
        getDocs(collection(db, firestoreCollections.acessoTelas)),
        getDocs(collection(db, firestoreCollections.acessoPerfisPadrao)),
      ]);

      if (screensSnapshot.empty || presetsSnapshot.empty) {
        await seedAccessCatalog();
        [screensSnapshot, presetsSnapshot] = await Promise.all([
          getDocs(collection(db, firestoreCollections.acessoTelas)),
          getDocs(collection(db, firestoreCollections.acessoPerfisPadrao)),
        ]);
      }

      const screensLoaded = screensSnapshot.docs
        .map((registro) =>
          normalizeScreenDocument(
            registro.id,
            registro.data() as AccessScreenDocument
          )
        )
        .filter((screen): screen is AppScreen => !!screen)
        .sort(
          (a, b) =>
            DEFAULT_APP_SCREENS.findIndex((screen) => screen.permission === a.permission) -
            DEFAULT_APP_SCREENS.findIndex((screen) => screen.permission === b.permission)
        );

      const presetsLoaded = presetsSnapshot.docs
        .map((registro) =>
          normalizePresetDocument(
            registro.id,
            registro.data() as AccessPresetDocument
          )
        )
        .filter((preset): preset is PermissionPresetConfig => !!preset)
        .sort(
          (a, b) =>
            DEFAULT_PERMISSION_PRESET_CONFIGS.findIndex((preset) => preset.role === a.role) -
            DEFAULT_PERMISSION_PRESET_CONFIGS.findIndex((preset) => preset.role === b.role)
        );

      setScreens(screensLoaded.length > 0 ? screensLoaded : DEFAULT_APP_SCREENS);
      setPresetConfigs(
        presetsLoaded.length > 0 ? presetsLoaded : DEFAULT_PERMISSION_PRESET_CONFIGS
      );
    } catch (error) {
      console.error('Erro ao carregar catalogo de acesso:', error);
      setScreens(DEFAULT_APP_SCREENS);
      setPresetConfigs(DEFAULT_PERMISSION_PRESET_CONFIGS);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  return (
    <AccessCatalogContext.Provider
      value={{
        screens,
        presetConfigs,
        loading,
        reload,
      }}
    >
      {children}
    </AccessCatalogContext.Provider>
  );
};

export const useAccessCatalog = () => {
  const context = useContext(AccessCatalogContext);

  if (!context) {
    throw new Error('useAccessCatalog deve ser usado dentro de um AccessCatalogProvider');
  }

  return context;
};
