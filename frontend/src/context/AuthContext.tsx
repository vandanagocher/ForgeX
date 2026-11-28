import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import type { User, UserSettings } from '../types';

interface AuthContextType {
  user: User | null;
  settings: UserSettings | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (token: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  updateSettings: (s: Partial<UserSettings>) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');

  const applyTheme = (t: 'light' | 'dark') => {
    if (t === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    setTheme(t);
  };

  const fetchSettings = async () => {
    try {
      const { data } = await api.get<UserSettings>('/api/settings');
      setSettings(data);
      applyTheme(data.theme);
    } catch {
      // ignore
    }
  };

  const fetchUser = useCallback(async () => {
    const token = localStorage.getItem('forgex_token');
    if (!token) {
      setIsLoading(false);
      return;
    }
    try {
      const { data } = await api.get<User>('/api/auth/me');
      setUser(data);
      await fetchSettings();
    } catch {
      localStorage.removeItem('forgex_token');
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    // Load theme from localStorage before fetching user
    const savedTheme = localStorage.getItem('forgex_theme') as 'light' | 'dark' | null;
    if (savedTheme) applyTheme(savedTheme);
    fetchUser();
  }, [fetchUser]);

  const login = async (token: string) => {
    localStorage.setItem('forgex_token', token);
    const { data } = await api.get<User>('/api/auth/me');
    setUser(data);
    await fetchSettings();
  };

  const logout = () => {
    localStorage.removeItem('forgex_token');
    setUser(null);
    setSettings(null);
  };

  const refreshUser = async () => {
    await fetchUser();
  };

  const updateSettings = (s: Partial<UserSettings>) => {
    setSettings(prev => prev ? { ...prev, ...s } : null);
    if (s.theme) applyTheme(s.theme);
  };

  const toggleTheme = async () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    applyTheme(newTheme);
    localStorage.setItem('forgex_theme', newTheme);
    try {
      await api.put('/api/settings', { theme: newTheme });
      setSettings(prev => prev ? { ...prev, theme: newTheme } : null);
    } catch {
      // ignore
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      settings,
      isLoading,
      isAuthenticated: !!user,
      login,
      logout,
      refreshUser,
      updateSettings,
      theme,
      toggleTheme
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
