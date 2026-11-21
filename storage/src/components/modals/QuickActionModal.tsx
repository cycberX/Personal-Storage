import React from 'react';
import { X, Zap, Upload, FolderPlus, RefreshCw, HardDrive } from 'lucide-react';
import { useNavigation } from '../../context/NavigationContext';
import { useToast } from '../../context/ToastContext';
import { GhostButton } from '../ui/GhostButton';
import { api } from '../../services/api';

export const QuickActionModal: React.FC = () => {
  const { isQuickActionModalOpen, setIsQuickActionModalOpen, setActiveSidebarMenu } = useNavigation();
  const { toast } = useToast();

  if (!isQuickActionModalOpen) return null;

  const actions = [
    {
      title: 'Upload to Cloud',
      desc: 'Send media or documents to Cloudinary',
      icon: Upload,
      color: 'text-amber-500 bg-amber-500/15',
      handler: () => {
        setActiveSidebarMenu('upload');
        setIsQuickActionModalOpen(false);
      },
    },
    {
      title: 'New Virtual Folder',
      desc: 'Create a sharded nested directory',
      icon: FolderPlus,
      color: 'text-emerald-500 bg-emerald-500/15',
      handler: () => {
        setActiveSidebarMenu('folders');
        setIsQuickActionModalOpen(false);
      },
    },
    {
      title: 'Purge OmniCache',
      desc: 'Clear memory store & flush Redis',
      icon: RefreshCw,
      color: 'text-amber-500 bg-amber-500/15',
      handler: async () => {
        setIsQuickActionModalOpen(false);
        const ok = await api.purgeCache();
        if (ok) {
          toast.success('OmniCache flushed successfully');
        } else {
          toast.error('Failed to flush cache');
        }
      },
    },
    {
      title: 'Storage Telemetry',
      desc: 'View cross-account quota & bandwidth',
      icon: HardDrive,
      color: 'text-violet-500 bg-violet-500/15',
      handler: () => {
        setActiveSidebarMenu('overview');
        setIsQuickActionModalOpen(false);
      },
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/60 dark:bg-black/80 backdrop-blur-md animate-in fade-in duration-150"
      onClick={() => setIsQuickActionModalOpen(false)}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full h-[100dvh] sm:h-auto sm:max-h-[90vh] sm:max-w-lg p-5 sm:p-6 rounded-none sm:rounded-3xl bg-white dark:bg-slate-900 border-0 sm:border border-slate-200/80 dark:border-white/10 shadow-2xl backdrop-blur-2xl text-slate-900 dark:text-white flex flex-col justify-start overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/[0.08] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-slate-100 dark:bg-white/10 text-foreground">
              <Zap className="w-5 h-5 fill-current" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Drive Quick Actions</h2>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-white/10 text-foreground font-semibold">
                  Command
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Instant cloud storage triggers</p>
            </div>
          </div>
          <GhostButton
            size="icon"
            onClick={() => setIsQuickActionModalOpen(false)}
            className="w-8 h-8 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </GhostButton>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3">
          {actions.map((act, i) => {
            const Icon = act.icon;
            return (
              <button
                key={i}
                onClick={act.handler}
                className="btn-ios group flex items-start gap-3 p-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200/80 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-left transition-all border border-slate-200/60 dark:border-white/[0.05] outline-none"
              >
                <div className={`p-2.5 rounded-xl shrink-0 ${act.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-primary transition-colors">
                    {act.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{act.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
