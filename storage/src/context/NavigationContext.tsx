import React, { createContext, useContext, useState } from 'react';
import { ApiFile } from '../services/api';

export type AppId =
  | 'overview'
  | 'folders'
  | 'files'
  | 'upload'
  | 'settings'
  | 'account'
  | string;

export type SidebarMenuId = 'overview' | 'folders' | 'files' | 'upload' | 'settings' | 'account';

export interface AccountDetails {
  name: string;
  email: string;
  role: string;
  avatar: string;
}

interface NavigationContextType {
  activeApp: AppId;
  setActiveApp: (app: AppId) => void;
  activeSidebarMenu: SidebarMenuId;
  setActiveSidebarMenu: (menu: SidebarMenuId) => void;
  // Shared active folder path for interconnected Folders & Files navigation
  currentFolderPath: string;
  setCurrentFolderPath: (path: string) => void;
  navigateToFolder: (path: string, targetMenu?: SidebarMenuId) => void;
  // Sidebar lock system
  isSidebarLocked: boolean;
  setIsSidebarLocked: (locked: boolean) => void;
  // Account details
  account: AccountDetails;
  updateAccount: (details: Partial<AccountDetails>) => void;
  // Global File Preview Modal
  previewFile: ApiFile | null;
  isPreviewOpen: boolean;
  openFilePreview: (file: ApiFile) => void;
  closeFilePreview: () => void;
  // Quick action & alert modals (legacy compatibility)
  isQuickActionModalOpen: boolean;
  setIsQuickActionModalOpen: (open: boolean) => void;
  isNotificationsOpen: boolean;
  setIsNotificationsOpen: (open: boolean) => void;
  unreadNotificationsCount: number;
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

export const NavigationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeApp, setActiveAppState] = useState<AppId>('overview');
  const [activeSidebarMenu, setActiveSidebarMenu] = useState<SidebarMenuId>('overview');
  const [currentFolderPath, setCurrentFolderPath] = useState<string>('/');
  const [isSidebarLocked, setIsSidebarLockedState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('sanos_sidebar_locked');
      return saved !== null ? saved === 'true' : true; // Always locked by default for desktop
    } catch {
      return true;
    }
  });

  const setIsSidebarLocked = (locked: boolean) => {
    setIsSidebarLockedState(locked);
    try {
      localStorage.setItem('sanos_sidebar_locked', String(locked));
    } catch {
      // ignore
    }
  };

  const [account, setAccount] = useState<AccountDetails>({
    name: 'Sanskar Bandgar',
    email: 'bandgarsanskar19@gmail.com',
    role: 'Super Administrator',
    avatar: 'https://avatars.githubusercontent.com/u/124874792?v=4',
  });

  const [isQuickActionModalOpen, setIsQuickActionModalOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [unreadNotificationsCount] = useState(2);

  // Global File Preview State
  const [previewFile, setPreviewFile] = useState<ApiFile | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const openFilePreview = (file: ApiFile) => {
    setPreviewFile(file);
    setIsPreviewOpen(true);
  };

  const closeFilePreview = () => {
    setIsPreviewOpen(false);
    setPreviewFile(null);
  };

  const setActiveApp = (appId: AppId) => {
    setActiveAppState(appId);
  };

  const updateAccount = (details: Partial<AccountDetails>) => {
    setAccount((prev) => ({ ...prev, ...details }));
  };

  const handleSetSidebarMenu = (menu: SidebarMenuId) => {
    setActiveSidebarMenu(menu);
    setActiveApp(menu);
  };

  const navigateToFolder = (path: string, targetMenu: SidebarMenuId = 'files') => {
    setCurrentFolderPath(path);
    setActiveSidebarMenu(targetMenu);
    setActiveApp(targetMenu);
  };

  return (
    <NavigationContext.Provider
      value={{
        activeApp,
        setActiveApp,
        activeSidebarMenu,
        setActiveSidebarMenu: handleSetSidebarMenu,
        currentFolderPath,
        setCurrentFolderPath,
        navigateToFolder,
        isSidebarLocked,
        setIsSidebarLocked,
        account,
        updateAccount,
        previewFile,
        isPreviewOpen,
        openFilePreview,
        closeFilePreview,
        isQuickActionModalOpen,
        setIsQuickActionModalOpen,
        isNotificationsOpen,
        setIsNotificationsOpen,
        unreadNotificationsCount,
      }}
    >
      {children}
    </NavigationContext.Provider>
  );
};

export const useNavigation = (): NavigationContextType => {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useNavigation must be used within a NavigationProvider');
  }
  return context;
};
