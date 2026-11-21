import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { cn } from '../lib/utils';

export type ToastType = 'success' | 'info' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  title?: string;
  message: string;
  type: ToastType;
  duration?: number;
}

interface ToastContextType {
  toasts: ToastItem[];
  showToast: (toast: Omit<ToastItem, 'id'>) => void;
  removeToast: (id: string) => void;
  toast: {
    success: (message: string, title?: string) => void;
    info: (message: string, title?: string) => void;
    warning: (message: string, title?: string) => void;
    error: (message: string, title?: string) => void;
  };
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isHovered, setIsHovered] = useState(false);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    ({ message, title, type = 'info', duration = 3800 }: Omit<ToastItem, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const newToast: ToastItem = { id, message, title, type, duration };

      // Keep toasts in queue
      setToasts((prev) => [...prev, newToast]);

      if (duration > 0) {
        window.setTimeout(() => {
          removeToast(id);
        }, duration);
      }
    },
    [removeToast]
  );

  const toast = {
    success: (message: string, title?: string) => showToast({ message, title, type: 'success' }),
    info: (message: string, title?: string) => showToast({ message, title, type: 'info' }),
    warning: (message: string, title?: string) => showToast({ message, title, type: 'warning' }),
    error: (message: string, title?: string) => showToast({ message, title, type: 'error' }),
  };

  // Actively show up to 3 toasts in an interactive stacked deck
  const activeDeck = toasts.slice(-3);

  return (
    <ToastContext.Provider value={{ toasts, showToast, removeToast, toast }}>
      {children}
      {/* 
        Interactive Stacked Toast Deck (Top-Right):
        Shows active 3 toasts with 3D stacking depth, spring animations, and hover expansion!
      */}
      <div
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="fixed top-5 right-5 z-[100] flex flex-col items-end pointer-events-auto select-none w-80 sm:w-96"
        aria-live="polite"
      >
        <div className="relative w-full h-20">
          {activeDeck.map((t, idx) => {
            const total = activeDeck.length;
            const posFromTop = total - 1 - idx; // 0 is frontmost, 1 is behind, 2 is furthest behind

            // Stacking transforms
            const scale = isHovered ? 1 : 1 - posFromTop * 0.05;
            const translateY = isHovered ? posFromTop * 68 : posFromTop * 10;
            const opacity = isHovered ? 1 : 1 - posFromTop * 0.18;
            const zIndex = 30 - posFromTop;

            const iconMap = {
              success: <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />,
              info: <Info className="w-4 h-4 text-[var(--accent-icon)] shrink-0" />,
              warning: <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />,
              error: <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />,
            };

            return (
              <div
                key={t.id}
                style={{
                  transform: `translateY(${translateY}px) scale(${scale})`,
                  opacity,
                  zIndex,
                }}
                className={cn(
                  'absolute top-0 right-0 w-full',
                  'flex items-start gap-3 p-3.5 rounded-full glassify',
                  'bg-white/95 text-slate-800 dark:bg-[#0f1424]/95 dark:text-white',
                  'shadow-xl shadow-slate-300/40 dark:shadow-2xl dark:shadow-black/70',
                  'border-t border-t-white/40 dark:border-t-white/10',
                  'border-b border-b-slate-200/80 dark:border-b-black/40',
                  'transition-all duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] animate-in slide-in-from-top-4 fade-in'
                )}
              >
                <div className="mt-0.5 ml-1">{iconMap[t.type]}</div>
                <div className="flex-1 min-w-0 pr-1">
                  {t.title && (
                    <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                      {t.title}
                    </div>
                  )}
                  <div className="text-xs text-slate-600 dark:text-white/70 leading-snug truncate">
                    {t.message}
                  </div>
                </div>
                <button
                  onClick={() => removeToast(t.id)}
                  className="btn-ios text-slate-400 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white p-1 rounded-full mr-1 transition-colors border-none outline-none"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextType => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
