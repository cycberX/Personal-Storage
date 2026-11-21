import React from 'react';
import { LayoutDashboard } from 'lucide-react';
import {
  FcContacts,
  FcPaid,
  FcCurrencyExchange,
  FcCalendar,
  FcSurvey,
  FcVip,
  FcLineChart,
  FcCommandLine,
  FcFolder,
  FcSettings,
  FcKindle,
} from 'react-icons/fc';
import { cn } from '../../lib/utils';

export interface AppIconProps {
  appId: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const AppIcon: React.FC<AppIconProps> = ({ appId, size = 'md', className }) => {
  const sizeClasses = {
    sm: 'w-7 h-7 rounded-[7px]',
    md: 'w-9 h-9 sm:w-10 sm:h-10 rounded-[10px] sm:rounded-[11px]',
    lg: 'w-12 h-12 rounded-[13px]',
  }[size];

  const renderIconContent = () => {
    switch (appId) {
      // 1. OVERVIEW: Lucide icon per user specification: "for overview and add dock button only use lucide icons other use Flat Color Icons"
      case 'overview':
        return (
          <div className="relative w-full h-full bg-gradient-to-b from-sky-400 via-sky-600 to-sky-700 dark:from-slate-700 dark:via-slate-800 dark:to-slate-900 flex items-center justify-center overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.45),transparent_60%)]" />
            <LayoutDashboard className="w-[58%] h-[58%] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)] transition-transform duration-150 group-hover:scale-105" />
          </div>
        );

      // 2. ALL OTHER APPLICATIONS: Flat Color Icons from react-icons/fc
      case 'contacts':
        return (
          <div className="relative w-full h-full bg-white/95 dark:bg-white/[0.08] backdrop-blur-md flex items-center justify-center overflow-hidden">
            <FcContacts className="w-[74%] h-[74%] drop-shadow-sm transition-transform duration-150 group-hover:scale-105" />
          </div>
        );

      case 'payments':
        return (
          <div className="relative w-full h-full bg-white/95 dark:bg-white/[0.08] backdrop-blur-md flex items-center justify-center overflow-hidden">
            <FcPaid className="w-[74%] h-[74%] drop-shadow-sm transition-transform duration-150 group-hover:scale-105" />
          </div>
        );

      case 'invoicing':
        return (
          <div className="relative w-full h-full bg-white/95 dark:bg-white/[0.08] backdrop-blur-md flex items-center justify-center overflow-hidden">
            <FcCurrencyExchange className="w-[74%] h-[74%] drop-shadow-sm transition-transform duration-150 group-hover:scale-105" />
          </div>
        );

      case 'bookings':
        return (
          <div className="relative w-full h-full bg-white/95 dark:bg-white/[0.08] backdrop-blur-md flex items-center justify-center overflow-hidden">
            <FcCalendar className="w-[74%] h-[74%] drop-shadow-sm transition-transform duration-150 group-hover:scale-105" />
          </div>
        );

      case 'forms':
        return (
          <div className="relative w-full h-full bg-white/95 dark:bg-white/[0.08] backdrop-blur-md flex items-center justify-center overflow-hidden">
            <FcSurvey className="w-[74%] h-[74%] drop-shadow-sm transition-transform duration-150 group-hover:scale-105" />
          </div>
        );

      case 'subscriptions':
        return (
          <div className="relative w-full h-full bg-white/95 dark:bg-white/[0.08] backdrop-blur-md flex items-center justify-center overflow-hidden">
            <FcVip className="w-[74%] h-[74%] drop-shadow-sm transition-transform duration-150 group-hover:scale-105" />
          </div>
        );

      case 'analytics':
        return (
          <div className="relative w-full h-full bg-white/95 dark:bg-white/[0.08] backdrop-blur-md flex items-center justify-center overflow-hidden">
            <FcLineChart className="w-[74%] h-[74%] drop-shadow-sm transition-transform duration-150 group-hover:scale-105" />
          </div>
        );

      case 'terminal':
        return (
          <div className="relative w-full h-full bg-white/95 dark:bg-white/[0.08] backdrop-blur-md flex items-center justify-center overflow-hidden">
            <FcCommandLine className="w-[74%] h-[74%] drop-shadow-sm transition-transform duration-150 group-hover:scale-105" />
          </div>
        );

      case 'settings':
        return (
          <div className="relative w-full h-full bg-white/95 dark:bg-white/[0.08] backdrop-blur-md flex items-center justify-center overflow-hidden">
            <FcSettings className="w-[74%] h-[74%] drop-shadow-sm transition-transform duration-150 group-hover:scale-105" />
          </div>
        );

      case 'files':
      default:
        return (
          <div className="relative w-full h-full bg-white/95 dark:bg-white/[0.08] backdrop-blur-md flex items-center justify-center overflow-hidden">
            {appId === 'files' ? (
              <FcFolder className="w-[74%] h-[74%] drop-shadow-sm transition-transform duration-150 group-hover:scale-105" />
            ) : (
              <FcKindle className="w-[74%] h-[74%] drop-shadow-sm transition-transform duration-150 group-hover:scale-105" />
            )}
          </div>
        );
    }
  };

  return (
    <div
      className={cn(
        'relative shrink-0 overflow-hidden shadow-md shadow-black/25',
        'ring-1 ring-inset ring-white/30',
        sizeClasses,
        className
      )}
    >
      {renderIconContent()}
      {/* Specular gloss sheen over top-left corner */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/30 via-white/5 to-transparent opacity-80" />
    </div>
  );
};
