import React from 'react';
import { HardDrive, FolderTree, Files, UploadCloud, Settings, User } from 'lucide-react';
import { useNavigation, SidebarMenuId } from '../../context/NavigationContext';
import { useAuth } from '../../context/AuthContext';
import { cn } from '../../lib/utils';

export const MobileBottomNav: React.FC = () => {
  const {
    activeSidebarMenu,
    setActiveSidebarMenu,
    account,
  } = useNavigation();
  const { user } = useAuth();

  const userAvatar = user?.avatar || account.avatar;
  const userName = user?.name || account.name;

  const navItems: { id: SidebarMenuId; label: string; icon: any }[] = [
    { id: 'overview', label: 'Overview', icon: HardDrive },
    { id: 'folders', label: 'Folders', icon: FolderTree },
    { id: 'files', label: 'Files', icon: Files },
    { id: 'upload', label: 'Upload', icon: UploadCloud },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <nav
      className={cn(
        'sm:hidden fixed bottom-0 left-0 right-0 z-50',
        'bg-[var(--sidebar-dock-bg)] text-foreground',
        'border-t border-white/10 dark:border-white/[0.06]',
        'backdrop-blur-xl px-2 py-1.5',
        'flex items-center justify-around select-none shadow-lg'
      )}
      role="navigation"
      aria-label="Mobile Navigation Bar"
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeSidebarMenu === item.id;
        return (
          <button
            key={item.id}
            onClick={() => setActiveSidebarMenu(item.id)}
            className={cn(
              'btn-ios relative flex flex-col items-center justify-center py-1 px-2 rounded-2xl transition-all',
              'border-none outline-none bg-transparent',
              isActive
                ? 'text-[var(--accent-icon)] font-semibold'
                : 'text-muted hover:text-foreground'
            )}
            aria-label={item.label}
            aria-pressed={isActive}
          >
            {isActive && (
              <span className="absolute -top-1 w-5 h-[2.5px] rounded-full bg-[var(--accent-icon)] shadow-[0_0_8px_var(--ghost-glow)]" />
            )}
            <Icon className={cn('w-4 h-4 mb-0.5', isActive && 'scale-110')} />
            <span className="text-[10px] leading-tight tracking-tight">{item.label}</span>
          </button>
        );
      })}

      {/* Account Profile avatar */}
      <button
        onClick={() => setActiveSidebarMenu('account')}
        className={cn(
          'btn-ios relative flex flex-col items-center justify-center py-1 px-2 rounded-2xl transition-all',
          'border-none outline-none bg-transparent',
          activeSidebarMenu === 'account'
            ? 'text-[var(--accent-icon)] font-semibold'
            : 'text-muted hover:text-foreground'
        )}
        aria-label="Account"
        aria-pressed={activeSidebarMenu === 'account'}
      >
        {activeSidebarMenu === 'account' && (
          <span className="absolute -top-1 w-5 h-[2.5px] rounded-full bg-[var(--accent-icon)] shadow-[0_0_8px_var(--ghost-glow)]" />
        )}
        <div className="relative mb-0.5">
          <img
            src={userAvatar}
            alt={userName}
            className={cn(
              'w-4 h-4 rounded-full object-cover ring-1',
              activeSidebarMenu === 'account'
                ? 'ring-[var(--accent-ring)]'
                : 'ring-white/20'
            )}
          />
        </div>
        <span className="text-[10px] leading-tight tracking-tight">Account</span>
      </button>
    </nav>
  );
};
