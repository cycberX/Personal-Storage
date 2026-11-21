import React from 'react';
import { X, Bell, Cloud, HardDrive, ShieldCheck } from 'lucide-react';
import { useNavigation } from '../../context/NavigationContext';
import { useToast } from '../../context/ToastContext';
import { GhostButton } from '../ui/GhostButton';

export const NotificationsModal: React.FC = () => {
  const { isNotificationsOpen, setIsNotificationsOpen } = useNavigation();
  const { toast } = useToast();

  if (!isNotificationsOpen) return null;

  const notifications = [
    {
      title: 'Cloudinary Shard Synced',
      desc: '2 accounts (primary & backup) actively listening',
      time: 'Just now',
      icon: Cloud,
      color: 'text-amber-500 bg-amber-500/15',
    },
    {
      title: 'Database Sharding Active',
      desc: '3 MongoDB cluster shards healthy and responsive',
      time: '15m ago',
      icon: HardDrive,
      color: 'text-emerald-500 bg-emerald-500/15',
    },
    {
      title: 'OmniCache Storage Ready',
      desc: 'In-memory tiered engine caching folder trees',
      time: '1h ago',
      icon: ShieldCheck,
      color: 'text-violet-500 bg-violet-500/15',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/60 dark:bg-black/80 backdrop-blur-md animate-in fade-in duration-150"
      onClick={() => setIsNotificationsOpen(false)}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full h-[100dvh] sm:h-auto sm:max-h-[90vh] sm:max-w-md p-5 sm:p-6 rounded-none sm:rounded-3xl bg-white dark:bg-slate-900 border-0 sm:border border-slate-200/80 dark:border-white/10 shadow-2xl backdrop-blur-2xl text-slate-900 dark:text-white flex flex-col justify-start overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/[0.08] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-slate-100 dark:bg-white/10 text-foreground">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Drive Alerts</h2>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-white/10 text-foreground font-semibold">
                  3 active
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Cloud & telemetry logs</p>
            </div>
          </div>
          <GhostButton
            size="icon"
            onClick={() => setIsNotificationsOpen(false)}
            className="w-8 h-8 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </GhostButton>
        </div>

        <div className="space-y-2.5 pt-3">
          {notifications.map((n, i) => {
            const Icon = n.icon;
            return (
              <div
                key={i}
                className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200/80 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] border border-slate-200/60 dark:border-white/[0.05] transition-colors"
              >
                <div className={`p-2 rounded-xl shrink-0 ${n.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-white">{n.title}</h3>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">{n.time}</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{n.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end pt-3 mt-auto sm:mt-4 border-t border-slate-200 dark:border-white/[0.08] shrink-0">
          <GhostButton
            variant="default"
            size="sm"
            onClick={() => {
              setIsNotificationsOpen(false);
              toast.info('All notifications marked as read');
            }}
            className="text-xs rounded-full"
          >
            Mark all read
          </GhostButton>
        </div>
      </div>
    </div>
  );
};
