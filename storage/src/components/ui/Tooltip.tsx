import React, { useState } from 'react';
import { cn } from '../../lib/utils';

interface TooltipProps {
  label: string;
  shortcut?: string;
  position?: 'top' | 'bottom';
  children: React.ReactNode;
  delayMs?: number;
}

export const Tooltip: React.FC<TooltipProps> = ({
  label,
  shortcut,
  position = 'top',
  children,
  delayMs = 120,
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [timeoutId, setTimeoutId] = useState<number | null>(null);

  const show = () => {
    const id = window.setTimeout(() => {
      setIsVisible(true);
    }, delayMs);
    setTimeoutId(id);
  };

  const hide = () => {
    if (timeoutId) clearTimeout(timeoutId);
    setIsVisible(false);
  };

  const posClass =
    position === 'top'
      ? 'bottom-full mb-2 -translate-x-1/2 left-1/2'
      : 'top-full mt-2 -translate-x-1/2 left-1/2';

  return (
    <div
      className="relative inline-flex items-center justify-center"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}
      {isVisible && (
        <div
          role="tooltip"
          className={cn(
            'pointer-events-none absolute z-50 whitespace-nowrap',
            'px-2.5 py-1 text-xs font-medium tracking-wide rounded-lg',
            'bg-slate-900 dark:bg-slate-800 text-slate-100',
            'border-none shadow-none',
            'animate-in fade-in zoom-in-95 duration-100',
            posClass
          )}
        >
          <span>{label}</span>
          {shortcut && (
            <span className="ml-1.5 px-1 py-0.2 text-[10px] bg-sky-500/20 text-sky-300 rounded font-mono">
              {shortcut}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
