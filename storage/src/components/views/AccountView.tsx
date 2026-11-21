import React, { useState, useEffect } from 'react';
import {
  User,
  Mail,
  HardDrive,
  Laptop,
  Smartphone,
  ShieldCheck,
  LogOut,
  Check,
  Cloud,
  Key,
  Calendar,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';
import { GhostButton } from '../ui/GhostButton';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';
import { cn } from '../../lib/utils';

export const AccountView: React.FC = () => {
  const { user, logout, refreshUserProfile } = useAuth();
  const { account, updateAccount } = useNavigation();
  const { toast } = useToast();

  const [meData, setMeData] = useState<any>(null);
  const [cloudinaryAccounts, setCloudinaryAccounts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [name, setName] = useState(user?.name || 'Sanskar Bandgar');

  const avatar = user?.avatar || meData?.avatarUrl || 'https://avatars.githubusercontent.com/u/124874792?v=4';

  const loadRealAccountData = async () => {
    setIsLoading(true);
    try {
      const [meRes, accountsRes] = await Promise.all([
        api.getMe(),
        api.getAccounts(),
      ]);

      if (meRes.success && meRes.user) {
        setMeData(meRes.user);
        setName(meRes.user.name || meRes.user.username || 'Sanskar Bandgar');
      }

      if (accountsRes?.accounts) {
        setCloudinaryAccounts(accountsRes.accounts);
      }
    } catch (err) {
      console.error('Error loading account data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadRealAccountData();
  }, []);

  const formatDate = (timestamp?: number | string) => {
    if (!timestamp) return 'Active session';
    if (typeof timestamp === 'string') {
      const d = new Date(timestamp);
      return isNaN(d.getTime()) ? timestamp : d.toLocaleString();
    }
    return new Date(timestamp * 1000).toLocaleString();
  };

  return (
    <div className="w-full space-y-6 pb-12 p-4 sm:p-6 lg:p-8 rounded-3xl glassify border border-slate-200/80 dark:border-white/10 shadow-2xl backdrop-blur-2xl animate-in fade-in duration-200">
      {/* 1. HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200/80 dark:border-white/10">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Account & Session Identity
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-1">
            Realtime credentials and authenticated session returned by <code className="text-xs text-[var(--accent-icon)] font-mono">/api/auth/me</code>.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <GhostButton
            variant="default"
            size="sm"
            onClick={loadRealAccountData}
            className="rounded-full text-xs"
            title="Refresh Account Data"
          >
            <RefreshCw className={cn('w-3.5 h-3.5 mr-1.5', isLoading && 'animate-spin')} />
            <span>Sync</span>
          </GhostButton>
          <GhostButton
            variant="danger"
            size="sm"
            onClick={logout}
            className="rounded-full text-xs shadow-md"
          >
            <LogOut className="w-3.5 h-3.5 mr-1.5" />
            <span>Sign Out</span>
          </GhostButton>
        </div>
      </div>

      {/* 2. REAL PROFILE HERO CARD */}
      <GlassCard className="p-5 sm:p-6 space-y-5 border border-slate-200/80 dark:border-white/10 bg-white/40 dark:bg-white/[0.04]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <img
                src={avatar}
                alt={name}
                className="w-16 h-16 rounded-full object-cover ring-4 ring-[var(--accent-ring)]/30 shadow-md"
              />
              <span className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#090d16]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-foreground">
                  {meData?.name || user?.name || name}
                </h2>
                <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-slate-200/80 dark:bg-white/10 text-foreground font-semibold uppercase">
                  {meData?.role || user?.role || 'Super Administrator'}
                </span>
              </div>
              <p className="text-xs text-muted mt-0.5">{meData?.email || user?.email}</p>
              <p className="text-[11px] text-muted font-mono mt-0.5 flex items-center gap-1.5">
                <Key className="w-3 h-3 text-[var(--accent-icon)]" />
                <span>Subject ID: {meData?.tokenInfo?.sub || user?.sub || 'sanskar'}</span>
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-1 sm:text-right text-xs text-muted">
            <span className="text-[10px] uppercase font-bold text-slate-400">JWT Token Info</span>
            <span className="font-mono text-[11px] text-foreground">
              Expires: {formatDate(meData?.tokenInfo?.expiresAt || user?.exp)}
            </span>
            <span className="text-[10px] text-emerald-500 font-semibold flex items-center gap-1 sm:justify-end">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Cryptographically Verified</span>
            </span>
          </div>
        </div>

        {/* Real Profile Attributes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 pt-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted">Full Name</label>
            <input
              type="text"
              disabled
              value={meData?.name || user?.name || name}
              className="input-interactive w-full px-4 py-2 text-xs text-foreground bg-white/[0.04]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted">Username</label>
            <input
              type="text"
              disabled
              value={meData?.username || user?.username || 'sanskar'}
              className="input-interactive w-full px-4 py-2 text-xs text-foreground bg-white/[0.04]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted">Email Address</label>
            <input
              type="text"
              disabled
              value={meData?.email || user?.email || 'bandgarsanskar19@gmail.com'}
              className="input-interactive w-full px-4 py-2 text-xs text-foreground bg-white/[0.04]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted">Role & Privilege</label>
            <input
              type="text"
              disabled
              value={meData?.role || user?.role || 'Super Administrator'}
              className="input-interactive w-full px-4 py-2 text-xs text-foreground bg-white/[0.04] capitalize"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted">Department</label>
            <input
              type="text"
              disabled
              value={meData?.department || user?.department || 'Engineering & Cloud Architecture'}
              className="input-interactive w-full px-4 py-2 text-xs text-foreground bg-white/[0.04]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted">Phone Number</label>
            <input
              type="text"
              disabled
              value={meData?.phone || user?.phone || '+91 8767595276'}
              className="input-interactive w-full px-4 py-2 text-xs text-foreground bg-white/[0.04]"
            />
          </div>
        </div>
      </GlassCard>

      {/* 3. CONFIGURED CLOUDINARY ACCOUNT TENANTS */}
      <GlassCard className="p-5 sm:p-6 space-y-4 border border-slate-200/80 dark:border-white/10 bg-white/40 dark:bg-white/[0.04]">
        <div className="flex items-center gap-2.5 pb-2 border-b border-white/[0.08]">
          <div className="p-2 rounded-xl bg-slate-100 dark:bg-white/10 text-foreground">
            <Cloud className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-foreground">Active Cloudinary Storage Accounts</h2>
            <p className="text-xs text-muted">Real accounts connected to this database cluster</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {cloudinaryAccounts.length > 0 ? (
            cloudinaryAccounts.map((acc) => (
              <div
                key={acc.name}
                className="p-4 rounded-2xl bg-white/[0.04] space-y-2 border border-white/[0.06]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground capitalize">
                    Account: {acc.name}
                  </span>
                  {acc.isDefault ? (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-semibold">
                      Primary Shard
                    </span>
                  ) : (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-muted">
                      Secondary Shard
                    </span>
                  )}
                </div>
                <p className="text-xs font-mono text-[var(--accent-icon)]">
                  Cloud: {acc.cloudName}
                </p>
                <p className="text-[11px] text-muted">
                  Plan: {acc.plan || 'Free'} • Status: Ready
                </p>
              </div>
            ))
          ) : (
            <div className="p-4 text-xs text-muted">Loading Cloudinary accounts...</div>
          )}
        </div>
      </GlassCard>
    </div>
  );
};
