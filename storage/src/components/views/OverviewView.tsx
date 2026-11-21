import React, { useEffect, useState } from 'react';
import {
  HardDrive,
  Files,
  FolderTree,
  FileText,
  UploadCloud,
  ArrowUpRight,
  ShieldCheck,
  Clock,
  Server,
  TrendingUp,
  RefreshCw,
  Cpu,
  Eye,
} from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';
import { GhostButton } from '../ui/GhostButton';
import { useNavigation } from '../../context/NavigationContext';
import { useToast } from '../../context/ToastContext';
import { api, StorageAnalyticsResponse, ApiFile, ApiFolder, DashboardOverviewData } from '../../services/api';
import { cn } from '../../lib/utils';

export const OverviewView: React.FC = () => {
  const { setActiveSidebarMenu, navigateToFolder, openFilePreview } = useNavigation();
  const { toast } = useToast();

  const [analytics, setAnalytics] = useState<StorageAnalyticsResponse | null>(null);
  const [dashboardOverview, setDashboardOverview] = useState<DashboardOverviewData | null>(null);
  const [recentFiles, setRecentFiles] = useState<ApiFile[]>([]);
  const [folders, setFolders] = useState<ApiFolder[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [analyticsData, filesData, foldersData, dashboardRes] = await Promise.all([
        api.getAnalytics(),
        api.getFiles({ limit: 8 }),
        api.getFolders(),
        api.getDashboardOverview(),
      ]);

      if (analyticsData) setAnalytics(analyticsData);
      if (filesData?.files) setRecentFiles(filesData.files);
      if (foldersData) setFolders(foldersData);
      if (dashboardRes?.data) setDashboardOverview(dashboardRes.data);
    } catch (err) {
      console.error('Error fetching overview data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const totalUsedFormatted = analytics?.combined?.storage?.usedFormatted || '0 B';
  const totalLimitFormatted = analytics?.combined?.storage?.limitFormatted || '50 GB';
  const usedPercent = analytics?.combined?.storage?.usedPercent ?? 0;
  const totalResources = analytics?.combined?.totalResources ?? 0;
  const accountsCount = analytics?.totalAccounts ?? 0;
  const bandwidthFormatted = analytics?.combined?.bandwidth?.usedFormatted || '0 B';
  const transformationsUsed = analytics?.combined?.transformations?.usedCount ?? 0;

  return (
    <div className="w-full space-y-6 pb-12 p-4 sm:p-6 lg:p-8 rounded-3xl glassify border border-slate-200/80 dark:border-white/10 shadow-2xl backdrop-blur-2xl animate-in fade-in duration-200">
      {/* 1. HEADER & CONTROLS */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200/80 dark:border-white/10">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              Storage Telemetry & Quota
            </h1>
            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-[var(--primary-badge-bg)] text-[var(--accent-icon)] font-semibold">
              Live API • {accountsCount} Accounts
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted mt-1">
            Real-time telemetry of your Cloudinary multi-account storage and sharded MongoDB virtual drive.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <GhostButton
            variant="default"
            size="sm"
            onClick={loadData}
            className="rounded-full text-xs"
            title="Refresh Telemetry"
          >
            <RefreshCw className={cn('w-3.5 h-3.5 mr-1.5', isLoading && 'animate-spin')} />
            <span>Refresh</span>
          </GhostButton>

          <GhostButton
            variant="default"
            size="sm"
            onClick={() => setActiveSidebarMenu('folders')}
            className="rounded-full text-xs"
          >
            <FolderTree className="w-3.5 h-3.5 mr-1.5" />
            <span>Folders</span>
          </GhostButton>

          <GhostButton
            variant="primary"
            size="sm"
            onClick={() => setActiveSidebarMenu('upload')}
            className="rounded-full text-xs shadow-md"
          >
            <UploadCloud className="w-3.5 h-3.5 mr-1.5" />
            <span>Upload Files</span>
          </GhostButton>
        </div>
      </div>

      {/* 2. MAIN STORAGE USAGE HERO CARD */}
      <GlassCard className="p-5 sm:p-7 space-y-5 border border-white/[0.06]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="text-xs font-semibold text-muted uppercase tracking-wider">
              Consumed Storage Quota
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl sm:text-4xl font-extrabold text-foreground">
                {totalUsedFormatted}
              </span>
              <span className="text-sm font-medium text-muted">
                of {totalLimitFormatted} ({usedPercent}% used)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 dark:bg-emerald-500/15 px-3 py-1 rounded-full flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Multi-Tenant Sharded</span>
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full space-y-2">
          <div className="w-full h-3.5 rounded-full bg-slate-200/60 dark:bg-white/[0.08] overflow-hidden flex p-0.5">
            <div
              style={{ width: `${Math.max(usedPercent, 2)}%` }}
              className="h-full rounded-full bg-slate-900 dark:bg-white transition-all duration-500"
            />
          </div>

          {/* Account Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {analytics?.accounts?.map((acc) => (
              <div
                key={acc.name}
                className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.05] space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span className="text-xs font-bold text-foreground">
                      Cloud: {acc.cloudName} ({acc.name})
                    </span>
                  </div>
                  {acc.isDefault ? (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-white/10 text-foreground font-semibold">
                      Primary
                    </span>
                  ) : (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.05] text-muted">
                      Secondary Shard
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between text-[11px] text-muted">
                  <span>Storage: {acc.storage?.usedFormatted || '0 B'}</span>
                  <span>Bandwidth: {acc.bandwidth?.usedFormatted || '0 B'}</span>
                </div>
              </div>
            )) || (
              <div className="p-3.5 rounded-2xl bg-white/[0.03] text-xs text-muted">
                Connecting to Cloudinary multi-account telemetry...
              </div>
            )}
          </div>
        </div>
      </GlassCard>

      {/* 3. KEY METRICS GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Total Resources */}
        <GlassCard className="p-4 sm:p-5 flex items-center gap-3.5 border border-white/[0.06]">
          <div className="p-3 rounded-2xl bg-slate-100 dark:bg-white/10 text-foreground shrink-0">
            <Files className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-muted uppercase tracking-wider block">
              Total Resources
            </span>
            <span className="text-xl font-bold text-foreground">
              {totalResources} Items
            </span>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 block mt-0.5">
              Sharded database
            </span>
          </div>
        </GlassCard>

        {/* Virtual Folders */}
        <GlassCard className="p-4 sm:p-5 flex items-center gap-3.5 border border-white/[0.06]">
          <div className="p-3 rounded-2xl bg-emerald-500/15 text-emerald-500 shrink-0">
            <FolderTree className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-muted uppercase tracking-wider block">
              Virtual Folders
            </span>
            <span className="text-xl font-bold text-foreground">
              {folders.length} Directories
            </span>
            <button
              onClick={() => setActiveSidebarMenu('folders')}
              className="text-[10px] text-[var(--accent-icon)] hover:underline block mt-0.5"
            >
              Explore tree →
            </button>
          </div>
        </GlassCard>

        {/* Bandwidth */}
        <GlassCard className="p-4 sm:p-5 flex items-center gap-3.5 border border-white/[0.06]">
          <div className="p-3 rounded-2xl bg-violet-500/15 text-violet-500 shrink-0">
            <Server className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-muted uppercase tracking-wider block">
              CDN Bandwidth
            </span>
            <span className="text-xl font-bold text-foreground">
              {bandwidthFormatted}
            </span>
            <span className="text-[10px] text-muted block mt-0.5">
              Global Cloudinary edge
            </span>
          </div>
        </GlassCard>

        {/* Transformations */}
        <GlassCard className="p-4 sm:p-5 flex items-center gap-3.5 border border-white/[0.06]">
          <div className="p-3 rounded-2xl bg-amber-500/15 text-amber-500 shrink-0">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-muted uppercase tracking-wider block">
              Transformations
            </span>
            <span className="text-xl font-bold text-foreground">
              {transformationsUsed} Used
            </span>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 block mt-0.5">
              OmniCache active
            </span>
          </div>
        </GlassCard>
      </div>

      {/* 3.5. CATEGORY & FILE TYPE BREAKDOWN (FROM /api/dashboard) */}
      {dashboardOverview?.categories && dashboardOverview.categories.length > 0 && (
        <GlassCard className="p-5 sm:p-6 space-y-4 border border-white/[0.06]">
          <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[var(--accent-icon)]" />
              <h3 className="text-sm font-bold text-foreground">Storage by Content Category</h3>
            </div>
            <span className="text-xs text-muted font-mono">
              {dashboardOverview.summary.totalFiles} Files • {dashboardOverview.summary.totalStorageFormatted}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {dashboardOverview.categories.map((cat) => (
              <div
                key={cat.category}
                className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.05] hover:bg-white/[0.06] transition-colors"
              >
                <span className="text-[10px] uppercase font-semibold text-muted block truncate">
                  {cat.category}
                </span>
                <span className="text-sm sm:text-base font-bold text-foreground block mt-0.5">
                  {cat.formattedSize}
                </span>
                <div className="flex items-center justify-between mt-1 text-[10px] text-muted">
                  <span>{cat.filesCount} {cat.filesCount === 1 ? 'file' : 'files'}</span>
                  <span className="font-semibold text-[var(--accent-icon)]">{cat.percentageOfStorage}%</span>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      {/* 4. RECENT REALTIME CLOUD ASSETS */}
      <GlassCard className="p-5 sm:p-6 space-y-4 border border-white/[0.06]">
        <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[var(--accent-icon)]" />
            <h3 className="text-sm font-bold text-foreground">Realtime Cloud Assets</h3>
          </div>
          <button
            onClick={() => setActiveSidebarMenu('files')}
            className="text-xs font-semibold text-[var(--accent-icon)] hover:underline inline-flex items-center gap-1"
          >
            <span>Open Files Explorer</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentFiles.length === 0 ? (
          <div className="py-8 text-center text-xs text-muted">
            No files currently in the database. Use the Upload menu to upload files to Cloudinary!
          </div>
        ) : (
          <div className="divide-y divide-white/[0.05]">
            {recentFiles.map((file) => (
              <div
                key={file._id}
                className="py-3 flex items-center justify-between gap-3 hover:bg-white/[0.04] px-2 rounded-xl transition-colors cursor-pointer group"
                onClick={() => openFilePreview(file)}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-white/10 text-foreground shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-foreground truncate group-hover:text-[var(--accent-icon)] transition-colors">
                      {file.fileName}
                    </p>
                    <p className="text-[11px] text-muted">
                      {file.sizeFormatted} • in{' '}
                      <span className="font-mono text-foreground">{file.folderPath}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openFilePreview(file);
                    }}
                    className="btn-ios p-1.5 text-muted hover:text-[var(--accent-icon)]"
                    title="Preview in App"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-mono font-bold text-muted hidden sm:inline">
                    {file.cloudinaryAccount || 'primary'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
};
