import React from 'react';
import { cn } from '../../lib/utils';

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

export const GlassCard: React.FC<GlassCardProps> = ({ children, className, ...props }) => {
  return (
    <div
      className={cn(
        'glassify rounded-3xl p-6 sm:p-7 border-none shadow-none text-foreground transition-all',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};
