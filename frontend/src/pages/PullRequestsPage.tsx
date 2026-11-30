import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { GitPullRequest, Play, CheckCircle2, Loader2, RefreshCw, FileDiff, ShieldCheck } from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';
import AgentExecutionTrace from '../components/AgentExecutionTrace';
import type { PRAnalysisResult } from '../types';

interface PR {
  number: number;
  title: string;
  user: { login: string };
  state: string;
  merged_at?: string | null;
  html_url: string;
  created_at: string;
}

interface PRFile {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch?: string;
}

const RECOMMENDATION_CONFIG = {
  approve: { color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20', label: 'Suggested: Approve (Manual)' },
  request_changes: { color: 'text-red-600 dark:text-red-400', bg: 'bg-red-500/10 border-red-500/20', label: 'Request Changes' },
  comment: { color: 'text-amber-600 dark:text-yellow-400', bg: 'bg-amber-500/10 border-amber-500/20', label: 'Comment' },
};

export default function PullRequestsPage() {
  const [repoName, setRepoName] = useState('');
  const [prState, setPrState] = useState<'all' | 'open' | 'closed'>('all');
  const [prs, setPrs] = useState<PR[]>([]);
  const [prFiles, setPrFiles] = useState<PRFile[]>([]);
  const [loadingPRs, setLoadingPRs] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<PRAnalysisResult | null>(null);
  const [selectedPR, setSelectedPR] = useState<PR | null>(null);
  const [githubConnected, setGithubConnected] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
  api.get('/api/github/status')
    .then(({ data }) => {
      setGithubConnected(data.connected);
      setIsDemo(data.is_demo === true);
    })
    .catch(() => {});
}, []);

  const fetchPRs = async () => {
    if (!repoName.trim()) return;
    setLoadingPRs(true);
    setError('');
    try {
      const [owner, repo] = repoName.trim().split('/');
      console.log('DEBUG repoName:', repoName);
console.log('DEBUG owner:', owner);
console.log('DEBUG repo:', repo);
      const { data } = await api.get<PR[]>(
  `/api/github/repositories/${owner}/${repo}/pulls?state=${prState}`
);
      setPrs(data);
    } catch (err: unknown) {
      setError((err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Failed to fetch PRs');
    } finally {
      setLoadingPRs(false);
    }
  };

  const handleAnalyze = async (pr: PR) => {
    setSelectedPR(pr);
    setAnalyzing(true);
    setResult(null);
    setPrFiles([]);
    setError('');
    try {
      const [owner, repo] = repoName.trim().split('/');
      const [detailRes, analysisRes] = await Promise.all([
        api.get(`/api/github/repositories/${owner}/${repo}/pulls/${pr.number}`),
        api.post<PRAnalysisResult>('/api/agent/analyze-pr', {
          repository_name: repoName.trim(),
          pr_number: pr.number,
        }),
      ]);
      setPrFiles(detailRes.data.files || []);
      setResult(analysisRes.data);
      toast.success('PR analysis complete!');
    } catch (err: unknown) {
      setError((err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };
  if (isDemo) {
  const demoPRs = [
    {
      number: 24,
      title: 'Fix authentication token validation',
      author: 'alex-dev',
      state: 'open',
      date: '2026-11-28',
      files: 3,
      additions: 42,
      deletions: 12,
      recommendation: 'Request Changes',
      severity: 'High',
      summary:
        'The pull request improves authentication handling but contains a potential security issue in token validation.',
      finding:
        'Token expiration is not properly checked before accepting an authentication request.',
      suggestion:
        'Validate token expiration and reject expired tokens before granting access.',
    },
    {
      number: 19,
      title: 'Improve API error handling',
      author: 'sarah-dev',
      state: 'open',
      date: '2026-11-26',
      files: 2,
      additions: 35,
      deletions: 8,
      recommendation: 'Comment',
      severity: 'Medium',
      summary:
        'The changes improve API error handling. A few edge cases should be reviewed before merging.',
      finding:
        'Some API exceptions do not provide consistent error responses.',
      suggestion:
        'Use a consistent error response structure across API endpoints.',
    },
    {
      number: 15,
      title: 'Update database query optimization',
      author: 'john-dev',
      state: 'closed',
      date: '2026-11-24',
      files: 4,
      additions: 67,
      deletions: 21,
      recommendation: 'Approve (Manual)',
      severity: 'Low',
      summary:
        'The database query improvements reduce unnecessary operations and improve readability.',
      finding:
        'No major issues detected in the reviewed changes.',
      suggestion:
        'Consider adding performance tests to monitor query execution time.',
    },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Pull Request Analysis
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Explore sample pull requests and automated code review results.
          </p>
        </div>

        <span className="text-xs px-3 py-1.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20">
          SIMULATED DEMO DATA
        </span>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {demoPRs.map((pr) => (
          <div key={pr.number} className="card space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-violet-500 font-mono text-sm">
                #{pr.number}
              </span>
              <span className={`text-xs px-2.5 py-1 rounded-full ${
                pr.state === 'open'
                  ? 'bg-emerald-500/10 text-emerald-500'
                  : 'bg-slate-500/10 text-slate-500'
              }`}>
                {pr.state}
              </span>
            </div>

            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white">
                {pr.title}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                by {pr.author} · {pr.date}
              </p>
            </div>

            <div className="flex gap-4 text-xs text-slate-500">
              <span>{pr.files} files changed</span>
              <span className="text-emerald-500">+{pr.additions}</span>
              <span className="text-red-500">-{pr.deletions}</span>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-700 pt-3 space-y-3">
              <div>
                <p className="text-xs text-slate-500 mb-1">ForgeX Recommendation</p>
                <p className="text-sm font-semibold text-violet-500">
                  {pr.recommendation}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500 mb-1">Review Summary</p>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  {pr.summary}
                </p>
              </div>

              <div className="rounded-lg bg-slate-100 dark:bg-slate-800/60 p-3">
                <p className="text-xs font-semibold text-amber-500 mb-1">
                  {pr.severity} Finding
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  {pr.finding}
                </p>
                <p className="text-xs text-slate-500 mt-2">
                  <strong>Suggestion:</strong> {pr.suggestion}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-emerald-500">
              <ShieldCheck className="w-4 h-4" />
              Read-only analysis · No automatic merging
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-slate-500">
        These are fictional pull requests created for the Judge Demo.
        No real GitHub repositories or pull requests are accessed.
      </p>
    </div>
  );
}

  if (!githubConnected) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="card text-center py-10">
          <GitPullRequest className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto mb-3" />
          <p className="text-slate-700 dark:text-slate-300 font-medium">GitHub Not Connected</p>
          <p className="text-slate-500 text-sm mt-1">Connect your GitHub account in Repositories first</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Pull Request Analysis</h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm">AI-powered PR review with diff inspection, security, and quality checks</p>
        </div>
        <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5" /> Read-only · Never auto-merges
        </span>
      </div>

      <div className="card">
        <h3 className="text-slate-900 dark:text-white font-semibold text-sm mb-3">Select Repository</h3>
        <div className="flex gap-2">
        <select
  value={prState}
  onChange={e => setPrState(e.target.value as 'all' | 'open' | 'closed')}
  className="input w-36"
>
  <option value="all">All PRs</option>
  <option value="open">Open PRs</option>
  <option value="closed">Closed PRs</option>
</select>
          <input
            type="text"
            value={repoName}
            onChange={e => setRepoName(e.target.value)}
            placeholder="owner/repository"
            className="input flex-1"
            onKeyDown={e => e.key === 'Enter' && fetchPRs()}
          />
          <button onClick={fetchPRs} disabled={loadingPRs} className="btn-primary flex items-center gap-2">
            {loadingPRs ? <RefreshCw className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            Load PRs
          </button>
        </div>
        {error && <p className="text-red-500 text-xs mt-2">{error}</p>}
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* PR List */}
        <div className="space-y-3">
          {prs.length === 0 && !loadingPRs ? (
            <div className="card text-center py-10">
              <GitPullRequest className="w-8 h-8 text-slate-400 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-slate-500 text-sm">Enter a repository name to load open PRs</p>
            </div>
          ) : (
            prs.map(pr => (
              <motion.div
                key={pr.number}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                className={`card cursor-pointer hover:border-violet-500/40 transition-all ${selectedPR?.number === pr.number ? 'border-violet-500 ring-1 ring-violet-500/30' : ''}`}
                onClick={() => handleAnalyze(pr)}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-violet-500 text-xs font-mono">#{pr.number}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full border ${
  pr.merged_at
    ? 'bg-purple-500/10 text-purple-600 border-purple-500/20'
    : pr.state === 'open'
      ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
      : 'bg-slate-500/10 text-slate-500 border-slate-500/20'
}`}>
  {pr.merged_at ? 'merged' : pr.state}
</span>
                    </div>
                    <p className="text-slate-900 dark:text-white font-medium text-sm truncate">{pr.title}</p>
                    <p className="text-slate-500 text-xs mt-1">by {pr.user?.login} · {new Date(pr.created_at).toLocaleDateString()}</p>
                  </div>
                  <button
                    onClick={e => { e.stopPropagation(); handleAnalyze(pr); }}
                    disabled={analyzing && selectedPR?.number === pr.number}
                    className="btn-primary text-xs py-1.5 flex items-center gap-1 ml-2"
                  >
                    {analyzing && selectedPR?.number === pr.number ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Play className="w-3 h-3" />
                    )}
                    Analyze
                  </button>
                </div>
              </motion.div>
            ))
          )}
        </div>

        {/* Result */}
        <div className="space-y-4">
          {analyzing && (
            <div className="card flex flex-col items-center justify-center py-16">
              <div className="w-8 h-8 border-2 border-violet-600/30 border-t-violet-600 rounded-full animate-spin mb-3" />
              <p className="text-slate-500 text-sm">Analyzing pull request...</p>
            </div>
          )}

          {result && !analyzing && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
              <div className="card">
                <div className="flex items-start justify-between mb-3 gap-2">
                  <div>
                    <h3 className="text-slate-900 dark:text-white font-semibold text-sm">{result.pr_title}</h3>
                    <p className="text-slate-500 text-xs mt-0.5">by {result.pr_author}</p>
                  </div>
                  {result.recommendation && (
                    <span className={`px-3 py-1 rounded-full text-xs font-medium border ${RECOMMENDATION_CONFIG[result.recommendation]?.bg} ${RECOMMENDATION_CONFIG[result.recommendation]?.color}`}>
                      {RECOMMENDATION_CONFIG[result.recommendation]?.label}
                    </span>
                  )}
                </div>
                <p className="text-slate-700 dark:text-slate-300 text-sm">{result.summary}</p>
              </div>

              {prFiles.length > 0 && (
                <div className="card space-y-2">
                  <h4 className="text-slate-900 dark:text-white font-semibold text-sm flex items-center gap-1.5">
                    <FileDiff className="w-4 h-4 text-violet-500" />
                    Modified Files & Diffs ({prFiles.length})
                  </h4>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {prFiles.map(f => (
                      <div key={f.filename} className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200 dark:border-[#1e2535]">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-mono text-slate-800 dark:text-slate-200">{f.filename}</span>
                          <span className="font-mono">
                            <span className="text-emerald-500">+{f.additions}</span>{' '}
                            <span className="text-red-500">-{f.deletions}</span>
                          </span>
                        </div>
                        {f.patch && (
                          <pre className="bg-slate-900 text-slate-300 rounded p-2 text-[11px] font-mono overflow-x-auto max-h-32">
                            {f.patch}
                          </pre>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.findings?.length > 0 && (
                <div className="card space-y-3">
                  <h4 className="text-slate-900 dark:text-white font-semibold text-sm">Findings ({result.findings.length})</h4>
                  {result.findings.map((f, i) => (
                    <div key={i} className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs font-bold uppercase ${f.severity === 'critical' ? 'text-red-500' : f.severity === 'high' ? 'text-orange-500' : 'text-amber-500'}`}>
                          {f.severity}
                        </span>
                        <span className="text-slate-500 text-xs font-mono">{f.file}</span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 text-sm">{f.description}</p>
                      {f.suggestion && <p className="text-slate-500 dark:text-slate-400 text-xs mt-1">{f.suggestion}</p>}
                    </div>
                  ))}
                </div>
              )}

              {result.positive_aspects?.length > 0 && (
                <div className="card">
                  <h4 className="text-slate-900 dark:text-white font-semibold text-sm mb-2">Positive Aspects</h4>
                  {result.positive_aspects.map((a, i) => (
                    <div key={i} className="flex items-start gap-2 mb-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mt-0.5 flex-shrink-0" />
                      <p className="text-slate-700 dark:text-slate-300 text-sm">{a}</p>
                    </div>
                  ))}
                </div>
              )}

              {result.task_id && <AgentExecutionTrace taskId={result.task_id} />}
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
