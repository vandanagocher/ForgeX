import { useState, useEffect } from 'react';
import { Settings, Sun, Moon, Key, Cpu, Bell, Save, Loader2, CheckCircle2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export default function SettingsPage() {
  const { user, settings, theme, toggleTheme, updateSettings } = useAuth();
  const [githubToken, setGithubToken] = useState('');
  const [modelOverride, setModelOverride] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings) {
      setModelOverride(settings.groq_model_override || '');
      setNotificationsEnabled(settings.notifications_enabled);
    }
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        theme,
        notifications_enabled: notificationsEnabled,
        groq_model_override: modelOverride.trim(),
      };
      if (githubToken.trim()) {
        payload.github_token = githubToken.trim();
      }
      const { data } = await api.put('/api/settings', payload);
      updateSettings(data);
      setGithubToken('');
      toast.success('Settings saved!');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Failed to save settings';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Settings</h2>
        <p className="text-slate-500 dark:text-slate-400 text-sm">
          Manage your appearance, AI model preferences, and GitHub integration
        </p>
      </div>

      {/* Account */}
      <div className="card space-y-2">
        <h3 className="text-slate-900 dark:text-white font-semibold text-sm">Account</h3>
        <div className="flex items-center justify-between text-sm">
          <div>
            <p className="text-slate-900 dark:text-white font-medium">{user?.full_name}</p>
            <p className="text-slate-500 text-xs">{user?.email}</p>
          </div>
          {user?.is_demo && (
            <span className="text-xs px-2.5 py-1 rounded-full bg-violet-500/10 text-violet-500 border border-violet-500/20 font-medium">
              Demo Account
            </span>
          )}
        </div>
      </div>

      {/* Theme */}
      <div className="card flex items-center justify-between">
        <div className="flex items-center gap-3">
          {theme === 'dark' ? <Moon className="w-5 h-5 text-violet-400" /> : <Sun className="w-5 h-5 text-amber-500" />}
          <div>
            <p className="text-slate-900 dark:text-white font-semibold text-sm">Appearance</p>
            <p className="text-slate-500 text-xs">Current theme: {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</p>
          </div>
        </div>
        <button onClick={toggleTheme} className="btn-secondary text-xs">
          Switch to {theme === 'dark' ? 'Light' : 'Dark'} Mode
        </button>
      </div>

      {/* Preferences Form */}
      <form onSubmit={handleSave} className="card space-y-5">
        <h3 className="text-slate-900 dark:text-white font-semibold text-sm flex items-center gap-2">
          <Settings className="w-4 h-4 text-violet-500" />
          Integrations & AI Preferences
        </h3>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5" /> GitHub Personal Access Token
            </label>
            {settings?.has_github_token && (
              <span className="text-xs text-emerald-500 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Configured
              </span>
            )}
          </div>
          <input
            type="password"
            value={githubToken}
            onChange={e => setGithubToken(e.target.value)}
            placeholder={settings?.has_github_token ? '•••••••••••••••• (leave blank to keep existing)' : 'ghp_xxxxxxxxxxxxxxxxxxxx'}
            className="input font-mono text-xs"
          />
          <p className="text-[11px] text-slate-500 mt-1">Stored securely on the backend; never exposed in browser storage.</p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5" /> Groq Model Override (optional)
          </label>
          <select
            value={modelOverride}
            onChange={e => setModelOverride(e.target.value)}
            className="input text-xs"
          >
            <option value="">Default (Server Environment Variable)</option>
            <option value="llama-3.3-70b-versatile">llama-3.3-70b-versatile</option>
            <option value="openai/gpt-oss-120b">openai/gpt-oss-120b</option>
            <option value="llama-3.1-8b-instant">llama-3.1-8b-instant</option>
            <option value="mixtral-8x7b-32768">mixtral-8x7b-32768</option>
          </select>
        </div>

        <label className="flex items-center justify-between cursor-pointer pt-1">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-2">
            <Bell className="w-4 h-4 text-slate-400" />
            Enable Task Notifications
          </span>
          <input
            type="checkbox"
            checked={notificationsEnabled}
            onChange={e => setNotificationsEnabled(e.target.checked)}
            className="w-4 h-4 accent-violet-600 rounded"
          />
        </label>

        <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2 text-sm">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Settings
        </button>
      </form>
    </div>
  );
}
