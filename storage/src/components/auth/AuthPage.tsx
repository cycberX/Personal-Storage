import React, { useState } from 'react';
import {
  Lock,
  User,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  CheckCircle2,
  HardDrive,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ThemeToggle } from '../ui/ThemeToggle';
import { cn } from '../../lib/utils';

export const AuthPage: React.FC = () => {
  const { login } = useAuth();
  const { toast } = useToast();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      toast.warning('Please enter your username and password.');
      return;
    }

    setIsLoading(true);
    const res = await login(username, password);
    setIsLoading(false);

    if (res.success) {
      toast.success(`Welcome to SanOS Drive, ${username}!`, 'Authentication Granted');
    } else {
      toast.error(res.error || 'Invalid credentials. Please verify and try again.', 'Access Denied');
    }
  };

  return (
    <div className="relative w-full max-w-md mx-auto flex flex-col items-center justify-center animate-in fade-in zoom-in-95 duration-300">
      {/* Top Floating Controls Bar */}
      <div className="w-full flex items-center justify-between pb-3 px-2">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-sky-600 to-sky-400 dark:from-white dark:to-slate-300 flex items-center justify-center shadow-md">
            <HardDrive className="w-3.5 h-3.5 text-white dark:text-slate-950" />
          </div>
          <span className="text-xs font-bold tracking-tight text-foreground dark:text-white">SanOS Drive</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--primary-badge-bg)] text-[var(--primary-badge-text)] font-mono font-semibold">
            Enterprise
          </span>
        </div>

        <div className="flex items-center bg-background rounded-full gap-2">
          <ThemeToggle variant="labeled" />
        </div>
      </div>

      {/* Main Glassified Auth Card */}
      <div className="w-full p-6 sm:p-8 rounded-[28px] glassify bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-white/10 shadow-2xl backdrop-blur-2xl">
        {/* Header Title */}
        <div className="text-center space-y-1.5 pb-5">
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground dark:text-white">
            Sign In to SanOS Drive
          </h1>
          <p className="text-xs text-muted dark:text-white/70">
            Enter your cloud storage administrator credentials
          </p>
        </div>

        {/* Login Form Fields */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Username Field */}
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-muted dark:text-white/80 ml-2">
              Username
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted dark:text-white/50" />
              <input
                type="text"
                required
                autoFocus
                placeholder="Enter username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="input-interactive w-full pl-10 pr-4 py-2.5 rounded-full text-xs text-foreground dark:text-white placeholder-muted dark:placeholder-white/40 outline-none"
              />
            </div>
          </div>

          {/* Password Field */}
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-muted dark:text-white/80 ml-2">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted dark:text-white/50" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-interactive w-full pl-10 pr-10 py-2.5 rounded-full text-xs text-foreground dark:text-white placeholder-muted dark:placeholder-white/40 outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted dark:text-white/50 hover:text-foreground"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Remember me and Security badge */}
          <div className="flex items-center justify-between pt-1 px-1">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded-full accent-[var(--accent-ring)] cursor-pointer"
              />
              <span className="text-xs text-muted dark:text-white/70">Remember workstation</span>
            </label>

            <span className="flex items-center gap-1 text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>JWT Verified</span>
            </span>
          </div>

          {/* Action Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isLoading}
              className="btn-3d btn-3d-primary w-full py-2.5 rounded-full text-xs font-bold tracking-wide flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
            >
              {isLoading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </form>

        {/* Footer info */}
        <div className="pt-5 mt-5 border-t border-slate-200/50 dark:border-white/[0.06] flex items-center justify-between text-[11px] text-muted dark:text-white/60">
          <span className="flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>Encrypted Sharded Auth</span>
          </span>
          <span className="font-mono">v1.0.0</span>
        </div>
      </div>
    </div>
  );
};
