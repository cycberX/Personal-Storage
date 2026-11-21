import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';

export interface AuthUser {
  name: string;
  username: string;
  email: string;
  avatar: string;
  role: string;
  department?: string;
  phone?: string;
  sub?: string;
  iat?: number | string;
  exp?: number | string;
  workspaceName: string;
}

export interface AuthContextType {
  isAuthenticated: boolean;
  user: AuthUser | null;
  login: (username: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  refreshUserProfile: () => Promise<void>;
  showOnboarding: boolean;
  setShowOnboarding: (show: boolean) => void;
  isSetupLoading: boolean;
  setIsSetupLoading: (loading: boolean) => void;
  triggerSetupExperience: () => void;
}

const DEFAULT_USER: AuthUser = {
  name: 'Sanskar Bandgar',
  username: 'sanskar',
  email: 'bandgarsanskar19@gmail.com',
  avatar: 'https://avatars.githubusercontent.com/u/124874792?v=4',
  role: 'Super Administrator',
  department: 'Engineering & Cloud Architecture',
  phone: '+91 8767595276',
  workspaceName: 'SanOS Drive Operations',
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('sanos_auth');
      return saved === 'true';
    } catch {
      return false;
    }
  });

  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const savedUser = localStorage.getItem('sanos_user');
      if (savedUser) return JSON.parse(savedUser);
      const isAuth = localStorage.getItem('sanos_auth') === 'true';
      return isAuth ? DEFAULT_USER : null;
    } catch {
      return null;
    }
  });

  const [showOnboarding, setShowOnboarding] = useState<boolean>(false);
  const [isSetupLoading, setIsSetupLoading] = useState<boolean>(false);

  const triggerSetupExperience = () => {
    setIsSetupLoading(true);
    setShowOnboarding(true);
  };

  const refreshUserProfile = async () => {
    try {
      const res = await api.getMe();
      if (res.success && res.user) {
        const u = res.user;
        const uname = u.username || 'sanskar';
        setUser({
          name: u.name || uname,
          username: uname,
          email: u.email || `${uname}@gmail.com`,
          avatar: u.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(uname)}`,
          role: u.role || 'Super Administrator',
          department: u.department,
          phone: u.phone,
          sub: u.tokenInfo?.sub || uname,
          iat: u.tokenInfo?.issuedAt,
          exp: u.tokenInfo?.expiresAt,
          workspaceName: 'SanOS Drive Operations',
        });
      }
    } catch (err) {
      console.warn('Failed to refresh user profile from /api/auth/me', err);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      refreshUserProfile();
    }
  }, [isAuthenticated]);

  useEffect(() => {
    try {
      localStorage.setItem('sanos_auth', String(isAuthenticated));
      if (user) {
        localStorage.setItem('sanos_user', JSON.stringify(user));
      } else {
        localStorage.removeItem('sanos_user');
      }
    } catch {
      // Storage unavailable fallback
    }
  }, [isAuthenticated, user]);

  const login = async (username: string, password: string): Promise<{ success: boolean; error?: string }> => {
    const cleanUser = username.trim();
    const cleanPass = password.trim();

    if (!cleanUser || !cleanPass) {
      return { success: false, error: 'Please enter both username and password.' };
    }

    const endpoints = [
      '/api/auth/login',
      'http://localhost:8000/api/auth/login',
    ];

    let lastError = '';

    for (const url of endpoints) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: cleanUser, password: cleanPass }),
        });

        const data = await res.json();

        if (res.ok && data.success && data.token) {
          api.setToken(data.token);
          const u = data.user || {};
          const authUser: AuthUser = {
            name: u.name || cleanUser,
            username: u.username || cleanUser,
            email: u.email || `${cleanUser}@gmail.com`,
            avatar: u.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(cleanUser)}`,
            role: u.role || 'administrator',
            department: u.department,
            phone: u.phone,
            workspaceName: 'SanOS Drive Operations',
          };

          setIsAuthenticated(true);
          setUser(authUser);
          setTimeout(refreshUserProfile, 100);
          return { success: true };
        } else {
          lastError = data?.error?.message || data?.message || 'Invalid username or password.';
          return { success: false, error: lastError };
        }
      } catch (err: any) {
        lastError = err.message || 'Connection error';
      }
    }

    // Offline fallback for testing
    if (
      (cleanUser === 'sanskar' && cleanPass === 'Sanskar19@') ||
      (cleanUser === 'admin' && cleanPass === 'adminpassword123')
    ) {
      setIsAuthenticated(true);
      setUser(DEFAULT_USER);
      return { success: true };
    }

    return {
      success: false,
      error: 'Unable to reach authentication server. Please check connection.',
    };
  };

  const logout = () => {
    setIsAuthenticated(false);
    setUser(null);
    setShowOnboarding(false);
    setIsSetupLoading(false);
    try {
      localStorage.removeItem('sanos_auth');
      localStorage.removeItem('sanos_user');
      localStorage.removeItem('sanos_jwt_token');
    } catch {
      // ignore
    }
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        user,
        login,
        logout,
        refreshUserProfile,
        showOnboarding,
        setShowOnboarding,
        isSetupLoading,
        setIsSetupLoading,
        triggerSetupExperience,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
