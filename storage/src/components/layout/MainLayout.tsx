import React from 'react';
import { Sidebar } from './Sidebar';
import { CenterWorkspace } from './CenterWorkspace';
import { MobileBottomNav } from './MobileBottomNav';
import { FilePreviewModal } from '../modals/FilePreviewModal';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';

export const MainLayout: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { previewFile, isPreviewOpen, closeFilePreview } = useNavigation();

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-[var(--shell-bg)] text-foreground transition-colors duration-300 antialiased font-sans border-none shadow-none">
      {/* 1. Desktop Sidebar: Hidden on mobile (<sm) and hidden on Auth view */}
      {isAuthenticated && <Sidebar />}

      {/* 2. Center Workspace */}
      <CenterWorkspace />

      {/* 3. Mobile Bottom Nav: Converted sidebar for mobile screens (<sm) */}
      {isAuthenticated && <MobileBottomNav />}

      {/* 4. Global In-App File Preview Modal: Centered across entire screen / viewport */}
      <FilePreviewModal
        file={previewFile}
        isOpen={isPreviewOpen}
        onClose={closeFilePreview}
      />
    </div>
  );
};
