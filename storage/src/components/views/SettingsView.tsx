import React, { useState, useEffect } from 'react';
import {
  Palette,
  Check,
  RotateCcw,
  Zap,
  RefreshCw,
} from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';
import { GhostButton } from '../ui/GhostButton';
import { ThemeToggle } from '../ui/ThemeToggle';
import { useWallpaper } from '../../context/WallpaperContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { api, CacheStatsResponse } from '../../services/api';
import { cn } from '../../lib/utils';

export const SettingsView: React.FC = () => {
  const { currentWallpaper, setWallpaper, overlayOpacity, setOverlayOpacity, presets, resetToDefault } =
    useWallpaper();
  const { toast } = useToast();

  const [cacheStats, setCacheStats] = useState<CacheStatsResponse | null>(null);
  const [isPurging, setIsPurging] = useState(false);

  useEffect(() => {
    api.getCacheStats().then((data) => {
      if (data) setCacheStats(data);
    });
  }, []);

  const handlePurgeCache = async () => {
    setIsPurging(true);
    const success = await api.purgeCache();
    setIsPurging(false);
    if (success) {
      toast.success('OmniCache tiered store has been purged and refreshed.', 'Cache Purged');
      const updated = await api.getCacheStats();
      if (updated) setCacheStats(updated);
    } else {
      toast.error('Failed to purge cache');
    }
  };

  return (
    <div className="w-full space-y-6 pb-12 p-4 sm:p-6 lg:p-8 rounded-3xl glassify border border-slate-200/80 dark:border-white/10 shadow-2xl backdrop-blur-2xl animate-in fade-in duration-200">
      {/* 1. HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200/80 dark:border-white/10">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Settings & Appearance
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-1">
            Active workspace controls: themes, dynamic wallpapers, and OmniCache memory store management.
          </p>
        </div>
      </div>

      {/* 2. OMNICACHE REALTIME ENGINE */}
      <GlassCard className="p-5 sm:p-6 space-y-4 border border-white/[0.06]">
        <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">OmniCache Memory Store</h2>
              <p className="text-xs text-muted">Tiered distributed in-memory cache for ultra-low latency file & folder queries</p>
            </div>
          </div>

          <GhostButton
            variant="default"
            size="sm"
            onClick={handlePurgeCache}
            disabled={isPurging}
            className="rounded-full text-xs"
          >
            <RefreshCw className={cn('w-3.5 h-3.5 mr-1.5', isPurging && 'animate-spin')} />
            <span>Purge Memory Cache</span>
          </GhostButton>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.05]">
            <span className="text-[10px] uppercase font-semibold text-muted block">Cache Engine</span>
            <span className="text-sm font-bold text-foreground block mt-0.5">
              {cacheStats?.cacheEngine || 'OmniCache'}
            </span>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400">Live & Active</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.05]">
            <span className="text-[10px] uppercase font-semibold text-muted block">Store Model</span>
            <span className="text-sm font-bold text-foreground block mt-0.5">
              {cacheStats?.storeType || 'TieredStore'}
            </span>
            <span className="text-[10px] text-muted">In-Memory + Database Sync</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.05]">
            <span className="text-[10px] uppercase font-semibold text-muted block">Cache Options</span>
            <span className="text-sm font-bold text-foreground block mt-0.5">
              TTL: {cacheStats?.options?.ttl || 60}s
            </span>
            <span className="text-[10px] text-muted">
              Capacity: {cacheStats?.options?.maxMemoryItems || 1000} items
            </span>
          </div>
        </div>
      </GlassCard>

      {/* 3. THEME & DESKTOP WALLPAPERS */}
      <GlassCard className="p-5 sm:p-6 space-y-4 border border-white/[0.06]">
        <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-violet-500/15 text-violet-500">
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">Theme & Wallpaper Canvas</h2>
              <p className="text-xs text-muted">Toggle dark/light mode and click presets to change your desktop wallpaper</p>
            </div>
          </div>

          <ThemeToggle />
        </div>

        {/* Wallpaper Presets */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted uppercase tracking-wider">
              Wallpaper Presets
            </span>
            <button
              onClick={resetToDefault}
              className="text-xs text-[var(--accent-icon)] hover:underline inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Default</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {presets.map((preset) => {
              const isActive = currentWallpaper === preset.url;
              return (
                <div
                  key={preset.id}
                  onClick={() => {
                    setWallpaper(preset.url, preset.name);
                    toast.info(`Applied ${preset.name} wallpaper`);
                  }}
                  className={cn(
                    'group relative aspect-video rounded-2xl overflow-hidden cursor-pointer border-none transition-all shadow-md',
                    isActive ? 'ring-2 ring-[var(--accent-ring)] scale-105' : 'hover:opacity-90'
                  )}
                >
                  <img
                    src={preset.thumbnail}
                    alt={preset.name}
                    className="w-full h-full object-cover"
                  />
                  {isActive && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                      <Check className="w-5 h-5 text-white" />
                    </div>
                  )}
                  <span className="absolute bottom-1.5 left-2 right-2 text-[10px] text-white font-medium truncate drop-shadow">
                    {preset.name}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Opacity Slider */}
          <div className="pt-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">Desktop Wallpaper Tint & Blur Opacity</span>
              <span className="font-mono text-foreground font-semibold">
                {Math.round(overlayOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0.1"
              max="0.8"
              step="0.05"
              value={overlayOpacity}
              onChange={(e) => setOverlayOpacity(parseFloat(e.target.value))}
              className="w-full accent-[var(--accent-icon)] cursor-pointer"
            />
          </div>
        </div>
      </GlassCard>
    </div>
  );
};
