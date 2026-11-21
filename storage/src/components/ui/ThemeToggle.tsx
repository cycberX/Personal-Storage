import React from 'react';
import { Sun, Moon, Laptop } from 'lucide-react';
import { useTheme, Theme } from '../../context/ThemeContext';
import { GhostButton } from './GhostButton';
import { cn } from '../../lib/utils';

interface ThemeToggleProps {
  variant?: 'icon' | 'labeled' | 'segmented';
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'icon';
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  variant = 'icon',
  className,
  size = 'icon',
}) => {
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  if (variant === 'segmented') {
    const options: { value: Theme; label: string; icon: typeof Sun }[] = [
      { value: 'light', label: 'Light', icon: Sun },
      { value: 'system', label: 'Auto', icon: Laptop },
      { value: 'dark', label: 'Dark', icon: Moon },
    ];

    return (
      <div
        className={cn(
          'inline-flex items-center p-1 rounded-2xl border-none',
          'bg-slate-200/60 dark:bg-white/[0.06]',
          className
        )}
        role="group"
        aria-label="Theme selection"
      >
        {options.map((opt) => {
          const Icon = opt.icon;
          const isActive = theme === opt.value;
          return (
            <button
              key={opt.value}
              onClick={() => setTheme(opt.value)}
              className={cn(
                'btn-ios relative flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border-none',
                'transition-all select-none outline-none',
                isActive
                  ? 'bg-white dark:bg-white/20 text-foreground font-semibold shadow-sm'
                  : 'text-muted hover:text-foreground hover:bg-white/40 dark:hover:bg-white/[0.06]'
              )}
              aria-pressed={isActive}
            >
              <Icon
                className={cn(
                  'w-3.5 h-3.5 transition-transform duration-150',
                  isActive && opt.value === 'light' && 'text-amber-500',
                  isActive && opt.value === 'dark' && 'text-[var(--accent-icon)]',
                  isActive && opt.value === 'system' && 'text-[var(--accent-icon)]'
                )}
              />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  if (variant === 'labeled') {
    return (
      <GhostButton
        onClick={toggleTheme}
        size={size === 'icon' ? 'md' : size}
        className={cn('group overflow-hidden border-none shadow-none', className)}
        aria-label={`Current theme is ${resolvedTheme}. Click to switch to ${isDark ? 'light' : 'dark'} mode.`}
      >
        <div className="relative w-4 h-4 mr-1">
          <Sun
            className={cn(
              'w-4 h-4 text-amber-500 transition-all duration-300 absolute inset-0',
              isDark ? '-rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100'
            )}
          />
          <Moon
            className={cn(
              'w-4 h-4 text-slate-700 dark:text-white transition-all duration-300 absolute inset-0',
              isDark ? 'rotate-0 scale-100 opacity-100' : 'rotate-90 scale-0 opacity-0'
            )}
          />
        </div>
        <span className="capitalize">{resolvedTheme}</span>
      </GhostButton>
    );
  }

  // Default 'icon' ghost toggle
  return (
    <GhostButton
      onClick={toggleTheme}
      size="icon"
      className={cn(
        'relative group overflow-hidden w-9 h-9 rounded-xl border-none shadow-none',
        'hover:shadow-[0_0_16px_var(--ghost-glow)]',
        className
      )}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
    >
      <Sun
        className={cn(
          'w-4 h-4 text-amber-500 transition-all duration-300 ease-out absolute',
          isDark ? '-rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100'
        )}
      />
      <Moon
        className={cn(
          'w-4 h-4 text-slate-700 dark:text-white transition-all duration-300 ease-out absolute',
          isDark ? 'rotate-0 scale-100 opacity-100' : 'rotate-90 scale-0 opacity-0'
        )}
      />
    </GhostButton>
  );
};
