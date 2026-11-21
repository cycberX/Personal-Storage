import React from 'react';
import { cn } from '../../lib/utils';

export interface GhostButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'primary' | 'subtle' | 'danger';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  active?: boolean;
  glow?: boolean;
  children: React.ReactNode;
}

export const GhostButton = React.forwardRef<HTMLButtonElement, GhostButtonProps>(
  (
    {
      className,
      variant = 'default',
      size = 'md',
      active = false,
      glow = true,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    const sizeClasses = {
      sm: 'h-8 px-3 text-xs gap-1.5 rounded-xl',
      md: 'h-9 px-3.5 text-sm gap-2 rounded-xl',
      lg: 'h-11 px-5 text-base gap-2.5 rounded-2xl',
      icon: 'h-9 w-9 p-0 rounded-xl justify-center',
    }[size];

    const variantClasses = {
      default: cn(
        'btn-3d btn-3d-white',
        active && 'ring-2 ring-[var(--accent-ring)]'
      ),
      primary: cn(
        'btn-3d btn-3d-primary font-semibold',
        glow && 'hover:shadow-[0_2px_10px_var(--ghost-glow)]',
        active && 'brightness-110'
      ),
      subtle: cn(
        'btn-ios bg-transparent text-muted hover:text-foreground',
        'hover:bg-slate-200/50 dark:hover:bg-white/[0.06]',
        active && 'text-[var(--accent-icon)] font-semibold'
      ),
      danger: cn(
        'btn-3d bg-gradient-to-b from-rose-500 to-rose-700 text-white border-t-white/35 border-b-rose-900',
        active && 'bg-rose-700'
      ),
    }[variant];

    return (
      <button
        ref={ref}
        disabled={disabled}
        className={cn(
          'group relative inline-flex items-center justify-center font-medium select-none outline-none',
          disabled && 'opacity-40 pointer-events-none cursor-not-allowed',
          sizeClasses,
          variantClasses,
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);

GhostButton.displayName = 'GhostButton';
