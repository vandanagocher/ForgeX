import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  GitBranch, Search, Star, Lock, Globe, ExternalLink, RefreshCw,
  AlertCircle, CheckCircle2, Trash2, Folder, FileCode, GitCommit, X, ArrowLeft
} from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';

interface Repo {
  full_name: string;
  name: string;
  description?: string;
  language?: string;
  private: boolean;
  default_branch: string;
  stargazers_count: number;
  updated_at: string;
  html_url: string;
}

interface RepoBranch {
  name: string;
}

interface RepoCommit {
  sha: string;
  commit: {
    message: string;
    author: { name: string; date: string };
  };
}

interface RepoContent {
  name: string;
  path: string;
  type: 'file' | 'dir';
  size?: number;
}

export default function RepositoriesPage() {
  const [repos, setRepos] = useState<Repo[]>([]);
  const [loading, setLoading] = useState(false);
  const [connected, setConnected] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [token, setToken] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [search, setSearch] = useState('');
  const [tokenError, setTokenError] = useState('');

  // Inspector state
  const [selectedRepo, setSelectedRepo] = useState<Repo | null>(null);
  const [branches, setBranches] = useState<RepoBranch[]>([]);
  const [selectedBranch, setSelectedBranch] = useState('');
  const [commits, setCommits] = useState<RepoCommit[]>([]);
  const [contents, setContents] = useState<RepoContent[]>([]);
  const [currentPath, setCurrentPath] = useState('');
  const [fileContent, setFileContent] = useState<{ path: string; content: string } | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);

  useEffect(() => {
    checkStatus();
  }, []);

  const checkStatus = async () => {
    try {
      const { data } = await api.get('/api/github/status');
      setConnected(data.connected);
      setIsDemo(data.is_demo === true);
      if (data.connected) fetchRepos();
    } catch {}
  };

  const fetchRepos = async () => {
    setLoading(true);
    try {
      const { data } = await api.get<Repo[]>('/api/github/repositories');
      setRepos(data);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      toast.error(msg || 'Failed to fetch repositories');
    } finally {
      setLoading(false);
    }
  };

  const openInspector = async (repo: Repo) => {
    setSelectedRepo(repo);
    setSelectedBranch(repo.default_branch);
    setCurrentPath('');
    setFileContent(null);
    setInspectLoading(true);
    try {
      const [owner, name] = repo.full_name.split('/');
      const [detailRes, contentsRes] = await Promise.all([
        api.get(`/api/github/repositories/${owner}/${name}`),
        api.get(`/api/github/repositories/${owner}/${name}/contents?ref=${repo.default_branch}`),
      ]);
      setBranches(detailRes.data.branches || []);
      setCommits(detailRes.data.recent_commits || []);
      setContents(Array.isArray(contentsRes.data) ? contentsRes.data : []);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Failed to inspect repository';
      toast.error(msg);
    } finally {
      setInspectLoading(false);
    }
  };

  const loadDirectory = async (path: string, branch = selectedBranch) => {
    if (!selectedRepo) return;
    setInspectLoading(true);
    setFileContent(null);
    try {
      const [owner, name] = selectedRepo.full_name.split('/');
      const { data } = await api.get(`/api/github/repositories/${owner}/${name}/contents?path=${encodeURIComponent(path)}&ref=${encodeURIComponent(branch)}`);
      setCurrentPath(path);
      setContents(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Failed to load directory';
      toast.error(msg);
    } finally {
      setInspectLoading(false);
    }
  };

  const loadFile = async (path: string) => {
    if (!selectedRepo) return;
    setInspectLoading(true);
    try {
      const [owner, name] = selectedRepo.full_name.split('/');
      const { data } = await api.get(`/api/github/repositories/${owner}/${name}/file?path=${encodeURIComponent(path)}&ref=${encodeURIComponent(selectedBranch)}`);
      setFileContent({ path: data.path, content: data.content });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Failed to load file';
      toast.error(msg);
    } finally {
      setInspectLoading(false);
    }
  };

  const handleConnect = async () => {
    setTokenError('');
    if (!token.trim()) {
      setTokenError('Please enter your GitHub Personal Access Token');
      return;
    }
    setConnecting(true);
    try {
      await api.post('/api/github/connect', { token });
      setConnected(true);
      setToken('');
      toast.success('GitHub connected!');
      fetchRepos();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Failed to connect';
      setTokenError(msg);
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await api.delete('/api/github/disconnect');
      setConnected(false);
      setRepos([]);
      setSelectedRepo(null);
      toast.success('GitHub disconnected');
    } catch {
      toast.error('Failed to disconnect');
    }
  };

  const filtered = repos.filter(r =>
    r.full_name.toLowerCase().includes(search.toLowerCase()) ||
    (r.description || '').toLowerCase().includes(search.toLowerCase())
  );

  if (!connected) {
    if (isDemo) {
  const demoRepos = [
    {
      name: 'sample-api',
      fullName: 'forgex-demo/sample-api',
      description: 'A sample Python REST API for demonstrating code analysis.',
      language: 'Python',
      stars: 24,
      branch: 'main',
    },
    {
      name: 'sample-frontend',
      fullName: 'forgex-demo/sample-frontend',
      description: 'A React and TypeScript frontend with sample review scenarios.',
      language: 'TypeScript',
      stars: 18,
      branch: 'main',
    },
    {
      name: 'payment-service',
      fullName: 'forgex-demo/payment-service',
      description: 'A sample Java payment service containing demo code issues.',
      language: 'Java',
      stars: 12,
      branch: 'develop',
    },
  ];

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Repositories</h1>
          <p className="text-sm text-gray-500 mt-1">
            Explore sample repositories and demonstrate ForgeX features.
          </p>
        </div>

        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/30">
          SIMULATED DEMO DATA
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {demoRepos.map((repo) => (
          <div
            key={repo.fullName}
            className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold text-lg">{repo.name}</h3>
                <p className="text-xs text-gray-500 mt-1">{repo.fullName}</p>
              </div>

              <span className="text-xs px-2 py-1 rounded-md bg-green-500/10 text-green-600">
                Public
              </span>
            </div>

            <p className="text-sm text-gray-500 min-h-10">
              {repo.description}
            </p>

            <div className="flex items-center justify-between text-sm text-gray-500">
              <span>{repo.language}</span>
              <span>★ {repo.stars}</span>
            </div>

            <div className="pt-3 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between text-xs text-gray-500">
              <span>Default branch: {repo.branch}</span>
              <span className="text-amber-500 font-medium">Demo</span>
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-gray-500">
        These repositories are fictional sample data for the Judge Demo.
        They are not connected to GitHub.
      </p>
    </div>
  );
}
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-6">Connect GitHub</h2>
        <div className="card space-y-5">
          <div className="flex items-start gap-3 p-4 bg-blue-500/5 border border-blue-500/20 rounded-lg">
            <AlertCircle className="w-5 h-5 text-blue-500 dark:text-blue-400 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-slate-700 dark:text-slate-300">
              <p className="font-medium text-blue-600 dark:text-blue-400 mb-1">GitHub Personal Access Token Required</p>
              <p>Go to <strong>GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)</strong></p>
              <p className="mt-1">Minimum required scopes: <code className="bg-slate-200 dark:bg-slate-800 px-1 rounded text-xs">public_repo</code> (or <code className="bg-slate-200 dark:bg-slate-800 px-1 rounded text-xs">repo</code> for private repos).</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">Personal Access Token</label>
            <input
              type="password"
              value={token}
              onChange={e => { setToken(e.target.value); setTokenError(''); }}
              placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
              className="input font-mono"
            />
            {tokenError && <p className="text-red-500 text-xs mt-1">{tokenError}</p>}
          </div>

          <button
            onClick={handleConnect}
            disabled={connecting}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            {connecting ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <><GitBranch className="w-4 h-4" /> Connect GitHub</>
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span className="text-emerald-600 dark:text-emerald-400 text-sm font-medium">GitHub Connected</span>
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Your Repositories</h2>
        </div>
        <div className="flex gap-2">
          <button onClick={fetchRepos} disabled={loading} className="btn-secondary flex items-center gap-2 text-sm">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button onClick={handleDisconnect} className="flex items-center gap-2 px-3 py-2 text-red-500 hover:bg-red-500/10 rounded-lg text-sm transition-all">
            <Trash2 className="w-4 h-4" />
            Disconnect
          </button>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search repositories..."
          className="input pl-10"
        />
      </div>

      <div className={`grid gap-5 ${selectedRepo ? 'lg:grid-cols-2' : ''}`}>
        {/* Repo List */}
        <div>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-8 h-8 border-2 border-violet-600/30 border-t-violet-600 rounded-full animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="card text-center py-12">
              <GitBranch className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto mb-3" />
              <p className="text-slate-500">No repositories found</p>
            </div>
          ) : (
            <div className={`grid gap-3 ${selectedRepo ? 'grid-cols-1' : 'md:grid-cols-2'}`}>
              {filtered.map((repo, i) => (
                <motion.div
                  key={repo.full_name}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.02 }}
                  onClick={() => openInspector(repo)}
                  className={`card cursor-pointer hover:border-violet-500/40 transition-all group ${
                    selectedRepo?.full_name === repo.full_name ? 'border-violet-500 ring-1 ring-violet-500/30' : ''
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {repo.private ? <Lock className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" /> : <Globe className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />}
                      <span className="text-slate-900 dark:text-white font-medium text-sm truncate group-hover:text-violet-500 transition-colors">
                        {repo.full_name}
                      </span>
                      <a
                        href={repo.html_url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={e => e.stopPropagation()}
                        className="text-slate-400 hover:text-violet-400"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    {repo.language && (
                      <span className="text-xs text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full flex-shrink-0">
                        {repo.language}
                      </span>
                    )}
                  </div>
                  {repo.description && (
                    <p className="text-slate-500 dark:text-slate-400 text-xs mb-3 line-clamp-2">{repo.description}</p>
                  )}
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span className="flex items-center gap-1"><Star className="w-3 h-3" />{repo.stargazers_count}</span>
                    <span className="flex items-center gap-1"><GitBranch className="w-3 h-3" />{repo.default_branch}</span>
                    <span>Updated {new Date(repo.updated_at).toLocaleDateString()}</span>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Repository Inspector */}
        <AnimatePresence>
          {selectedRepo && (
            <motion.div
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              className="card space-y-4 h-fit sticky top-6"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-[#1e2535]">
                <div>
                  <h3 className="text-slate-900 dark:text-white font-semibold text-sm">{selectedRepo.full_name}</h3>
                  <p className="text-slate-500 text-xs">Branches, files, and recent commits</p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedBranch}
                    onChange={e => {
                      setSelectedBranch(e.target.value);
                      loadDirectory('', e.target.value);
                    }}
                    className="input w-auto text-xs py-1"
                  >
                    {branches.map(b => <option key={b.name} value={b.name}>{b.name}</option>)}
                  </select>
                  <button onClick={() => setSelectedRepo(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Files & Folders */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Files {currentPath ? `/ ${currentPath}` : ''}
                  </span>
                  {(currentPath || fileContent) && (
                    <button
                      onClick={() => {
                        if (fileContent) {
                          setFileContent(null);
                        } else {
                          const parent = currentPath.split('/').slice(0, -1).join('/');
                          loadDirectory(parent);
                        }
                      }}
                      className="text-xs text-violet-500 hover:underline flex items-center gap-1"
                    >
                      <ArrowLeft className="w-3 h-3" /> Back
                    </button>
                  )}
                </div>

                {inspectLoading ? (
                  <div className="py-8 flex justify-center">
                    <div className="w-6 h-6 border-2 border-violet-600/30 border-t-violet-600 rounded-full animate-spin" />
                  </div>
                ) : fileContent ? (
                  <div className="space-y-2">
                    <div className="text-xs font-mono text-violet-500">{fileContent.path}</div>
                    <pre className="bg-slate-900 text-slate-200 rounded-lg p-3 text-xs font-mono overflow-x-auto max-h-72">
                      {fileContent.content}
                    </pre>
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-200 dark:divide-[#1e2535] border border-slate-200 dark:border-[#1e2535] rounded-lg">
                    {contents.map(item => (
                      <button
                        key={item.path}
                        onClick={() => item.type === 'dir' ? loadDirectory(item.path) : loadFile(item.path)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-colors text-xs"
                      >
                        {item.type === 'dir' ? (
                          <Folder className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                        ) : (
                          <FileCode className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        )}
                        <span className="text-slate-800 dark:text-slate-200 font-mono truncate">{item.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Commits */}
              {commits.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <GitCommit className="w-3.5 h-3.5" /> Recent Commits
                  </h4>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {commits.map(c => (
                      <div key={c.sha} className="text-xs p-2 rounded bg-slate-50 dark:bg-[#0d0f14] border border-slate-200 dark:border-[#1e2535]">
                        <p className="text-slate-800 dark:text-slate-200 font-medium truncate">{c.commit.message.split('\n')[0]}</p>
                        <p className="text-slate-500 text-[11px] mt-0.5">
                          <span className="font-mono text-violet-500">{c.sha.slice(0, 7)}</span> · {c.commit.author.name}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
