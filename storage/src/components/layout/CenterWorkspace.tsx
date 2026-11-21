import React from 'react';
import { useWallpaper } from '../../context/WallpaperContext';
import { useNavigation } from '../../context/NavigationContext';
import { useAuth } from '../../context/AuthContext';
import { AuthPage } from '../auth/AuthPage';
import { OverviewView } from '../views/OverviewView';
import { FoldersView } from '../views/FoldersView';
import { FilesView } from '../views/FilesView';
import { UploadView } from '../views/UploadView';
import { SettingsView } from '../views/SettingsView';
import { AccountView } from '../views/AccountView';
import { cn } from '../../lib/utils';

export const CenterWorkspace: React.FC = () => {
  const { currentWallpaper, overlayOpacity } = useWallpaper();
  const { activeSidebarMenu } = useNavigation();
  const { isAuthenticated } = useAuth();

  const renderActiveView = () => {
    if (!isAuthenticated) {
      return <AuthPage />;
    }

    switch (activeSidebarMenu) {
      case 'overview':
        return <OverviewView />;
      case 'folders':
        return <FoldersView />;
      case 'files':
        return <FilesView />;
      case 'upload':
        return <UploadView />;
      case 'settings':
        return <SettingsView />;
      case 'account':
        return <AccountView />;
      default:
        return <OverviewView />;
    }
  };

  return (
    <main
      className={cn(
        // Generous margin on desktop/tablet, ZERO margin on mobile
        'relative flex-1 flex flex-col h-full w-full overflow-hidden select-none',
        'p-0 sm:p-4 md:p-6 transition-all duration-300'
      )}
    >
      <div className="relative w-full h-full flex flex-col">
        {/* WALLPAPER CANVAS */}
        <div
          className={cn(
            'relative w-full h-full overflow-hidden border-none shadow-none',
            'rounded-none sm:rounded-[28px]',
            'transition-all duration-500 ease-out flex flex-col'
          )}
          style={{
            backgroundImage: `url(${currentWallpaper})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
          }}
        >
          {/* Subtle translucent overlay for text & card readability */}
          <div
            className="absolute inset-0 transition-opacity duration-300 pointer-events-none"
            style={{
              backgroundColor: `rgba(10, 12, 16, ${overlayOpacity})`,
              backdropFilter: 'blur(1.5px)',
              WebkitBackdropFilter: 'blur(1.5px)',
            }}
          />

          {/* 
            WORKSPACE CONTENT WINDOW:
            - Full width spanning across the entire X-axis
            - Smooth vertical scroll
          */}
          <div
            className={cn(
              'relative h-full w-full overflow-y-auto z-10 flex flex-col',
              isAuthenticated
                ? 'px-3 sm:px-6 lg:px-8 pt-4 pb-20 sm:pt-6 sm:pb-10'
                : 'p-4 items-center justify-center'
            )}
          >
            <div className="w-full">
              {renderActiveView()}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};
