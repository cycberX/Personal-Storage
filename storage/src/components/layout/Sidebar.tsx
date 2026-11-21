import React, { useState } from 'react';
import {
  HardDrive,
  FolderTree,
  Files,
  UploadCloud,
  Settings,
  User,
  Lock,
  Unlock,
} from 'lucide-react';
import { useNavigation, SidebarMenuId } from '../../context/NavigationContext';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { Tooltip } from '../ui/Tooltip';
import { cn } from '../../lib/utils';

export const Sidebar: React.FC = () => {
  const {
    activeSidebarMenu,
    setActiveSidebarMenu,
    isSidebarLocked,
    setIsSidebarLocked,
    account,
  } = useNavigation();
  const { user } = useAuth();

  const userAvatar = user?.avatar || account.avatar;
  const userName = user?.name || account.name;
  const userEmail = user?.email || account.email;

  const { toast } = useToast();
  const [isHovered, setIsHovered] = useState(false);

  // Expanded if locked or currently hovered
  const isExpanded = isSidebarLocked || isHovered;

  const toggleLock = () => {
    const nextLocked = !isSidebarLocked;
    setIsSidebarLocked(nextLocked);
    toast.info(
      nextLocked ? 'Sidebar pinned open' : 'Sidebar set to auto-collapse',
      nextLocked ? 'Sidebar Locked' : 'Sidebar Unlocked'
    );
  };

  const menuItems: { id: SidebarMenuId; label: string; icon: any }[] = [
    { id: 'overview', label: 'Overview', icon: HardDrive },
    { id: 'folders', label: 'Folders', icon: FolderTree },
    { id: 'files', label: 'Files', icon: Files },
    { id: 'upload', label: 'Upload', icon: UploadCloud },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'account', label: 'Account', icon: User },
  ];

  return (
    <aside
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={cn(
        // Hidden on mobile (<sm), flex on tablet/desktop (sm:flex)
        'relative hidden sm:flex flex-col justify-between h-full z-40 select-none shrink-0',
        'bg-[var(--sidebar-dock-bg)] text-foreground border-none shadow-none',
        'transition-all duration-300 ease-in-out',
        isExpanded ? 'w-52' : 'w-16'
      )}
    >
      {/* 1. TOP: SANOS STORAGE LOGO & VERSION */}
      <div className="flex items-center justify-between px-3.5 pt-5 pb-3 shrink-0">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="flex items-center justify-center w-9 h-9 rounded-2xl bg-gradient-to-b from-sky-400 to-sky-600 dark:from-white dark:to-slate-300 text-white dark:text-slate-900 shrink-0 shadow-md shadow-sky-600/30 dark:shadow-none border-t border-t-white/35 dark:border-t-white/60 border-b border-b-sky-800 dark:border-b-slate-400">
            <HardDrive className="w-4 h-4" />
          </div>
          {isExpanded && (
            <div className="flex flex-col min-w-0 transition-opacity duration-200">
              <span className="font-bold text-sm tracking-tight text-foreground leading-tight">
                SanOS Drive
              </span>
              <span className="text-[10px] text-muted font-mono">Multi-Account</span>
            </div>
          )}
        </div>

        {/* Locking System Button with 3D Effect */}
        {isExpanded && (
          <button
            onClick={toggleLock}
            className={cn(
              'btn-ios p-1.5 rounded-xl transition-colors border-none outline-none',
              isSidebarLocked
                ? 'text-[var(--accent-icon)] bg-[var(--primary-badge-bg)]'
                : 'text-muted hover:text-foreground hover:bg-slate-200/50 dark:hover:bg-white/[0.08]'
            )}
            title={isSidebarLocked ? 'Unlock Sidebar (Auto-collapse)' : 'Lock Sidebar (Keep pinned)'}
            aria-label={isSidebarLocked ? 'Unlock Sidebar' : 'Lock Sidebar'}
          >
            {isSidebarLocked ? (
              <Lock className="w-3.5 h-3.5" />
            ) : (
              <Unlock className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>

      {/* 2. MENU PINNED DIRECTLY AT THE TOP OF SIDEBAR */}
      <div className="px-2.5 pt-2 pb-4 space-y-1.5 mt-2 mb-auto flex-1 overflow-y-auto scrollbar-none">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSidebarMenu === item.id;

          const buttonContent = (
            <button
              onClick={() => setActiveSidebarMenu(item.id)}
              className={cn(
                'btn-ios group relative flex items-center w-full rounded-2xl text-xs border-none shadow-none',
                'transition-all duration-150 select-none outline-none bg-transparent',
                isExpanded ? 'gap-3 px-3 py-2.5 justify-start' : 'justify-center h-10 w-11 mx-auto p-0',
                isActive
                  ? 'text-[var(--accent-icon)] font-semibold'
                  : 'text-muted hover:text-foreground hover:bg-slate-200/30 dark:hover:bg-white/[0.04]'
              )}
              aria-label={item.label}
              aria-pressed={isActive}
            >
              {/* Active line indicator */}
              {isActive && (
                <span
                  className={cn(
                    'absolute rounded-full bg-[var(--accent-icon)] shadow-[0_0_8px_var(--ghost-glow)]',
                    isExpanded ? 'left-0 top-1.5 bottom-1.5 w-1' : 'left-0 top-2 bottom-2 w-1'
                  )}
                />
              )}

              <Icon
                className={cn(
                  'w-4 h-4 shrink-0 transition-transform duration-150',
                  isActive
                    ? 'text-[var(--accent-icon)] scale-110 ml-1'
                    : 'text-muted group-hover:text-foreground'
                )}
              />

              {isExpanded && (
                <span className="truncate font-medium">{item.label}</span>
              )}
            </button>
          );

          if (!isExpanded) {
            return (
              <Tooltip key={item.id} label={item.label} position="bottom">
                {buttonContent}
              </Tooltip>
            );
          }

          return <div key={item.id}>{buttonContent}</div>;
        })}
      </div>

      {/* 3. BOTTOM: USER DETAILS WITH CIRCULAR AVATAR */}
      <div className="p-3 shrink-0">
        <button
          onClick={() => setActiveSidebarMenu('account')}
          className={cn(
            'btn-ios w-full flex items-center rounded-2xl bg-slate-100/80 dark:bg-white/[0.04] hover:bg-slate-200/60 dark:hover:bg-white/[0.08] transition-all border-none outline-none text-left',
            isExpanded ? 'gap-3 p-2.5' : 'justify-center p-1.5'
          )}
          title="View Account Profile"
        >
          <div className="relative shrink-0">
            <img
              src={userAvatar}
              alt={userName}
              className="w-8 h-8 rounded-full object-cover ring-2 ring-[var(--accent-ring)]/30 shadow-sm"
            />
            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-600 dark:bg-emerald-400 ring-2 ring-[var(--sidebar-dock-bg)]" />
          </div>

          {isExpanded && (
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-foreground truncate leading-tight">
                {userName}
              </span>
              <span className="text-[10px] text-muted truncate">{userEmail}</span>
            </div>
          )}
        </button>
      </div>
    </aside>
  );
};
