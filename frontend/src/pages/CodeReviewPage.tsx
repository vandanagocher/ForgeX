import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Code2, Play, Copy, ChevronDown, ChevronUp, AlertTriangle,
  CheckCircle2, AlertCircle, Info, Loader2, FileCode, GitBranch, History
} from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';
import AgentExecutionTrace from '../components/AgentExecutionTrace';
import type { CodeReviewResult, CodeIssue } from '../types';

const LANGUAGES = ['python', 'javascript', 'typescript', 'java', 'go', 'rust', 'cpp', 'c', 'csharp', 'php', 'ruby', 'swift', 'kotlin'];

const SEVERITY_CONFIG = {
  critical: { color: 'text-red-500 dark:text-red-400', bg: 'bg-red-500/10 border-red-500/20', icon: AlertTriangle },
  high: { color: 'text-orange-500 dark:text-orange-400', bg: 'bg-orange-500/10 border-orange-500/20', icon: AlertCircle },
  medium: { color: 'text-amber-500 dark:text-yellow-400', bg: 'bg-amber-500/10 border-amber-500/20', icon: AlertCircle },
  low: { color: 'text-blue-500 dark:text-blue-400', bg: 'bg-blue-500/10 border-blue-500/20', icon: Info },
};

function IssueCard({ issue }: { issue: CodeIssue }) {
  const [expanded, setExpanded] = useState(false);
  const cfg = SEVERITY_CONFIG[issue.severity] || SEVERITY_CONFIG.low;

  const copyFix = () => {
    if (issue.corrected_code) {
      navigator.clipboard.writeText(issue.corrected_code);
      toast.success('Correction copied!');
    }
  };

  return (
    <div className={`border rounded-xl overflow-hidden ${cfg.bg}`}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-3 p-4 text-left"
      >
        <cfg.icon className={`w-4 h-4 ${cfg.color} flex-shrink-0`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className={`text-xs font-bold uppercase ${cfg.color}`}>{issue.severity}</span>
            <span className="text-slate-500 text-xs">·</span>
            <span className="text-slate-500 dark:text-slate-400 text-xs">{issue.category}</span>
            {issue.line_reference && (
              <span className="text-slate-500 text-xs">· {issue.line_reference}</span>
            )}
          </div>
          <p className="text-slate-900 dark:text-white font-medium text-sm mt-0.5">{issue.title}</p>
        </div>
        {expanded ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="border-t border-slate-200 dark:border-white/5 p-4 space-y-3"
          >
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Explanation</p>
              <p className="text-slate-700 dark:text-slate-300 text-sm">{issue.explanation}</p>
            </div>
            {issue.code_snippet && (
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Problematic Code</p>
                <pre className="bg-slate-900 rounded-lg p-3 text-xs text-red-300 font-mono overflow-x-auto">{issue.code_snippet}</pre>
              </div>
            )}
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Suggestion</p>
              <p className="text-slate-700 dark:text-slate-300 text-sm">{issue.suggestion}</p>
            </div>
            {issue.corrected_code && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Corrected Code</p>
                  <button onClick={copyFix} className="flex items-center gap-1 text-xs text-violet-500 hover:text-violet-400 transition-colors">
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                </div>
                <pre className="bg-slate-900 rounded-lg p-3 text-xs text-emerald-300 font-mono overflow-x-auto">{issue.corrected_code}</pre>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface ReviewHistoryItem {
  id: number;
  language: string;
  repository_name?: string;
  file_path?: string;
  summary?: string;
  overall_score?: number;
  issues: CodeIssue[];
  created_at: string;
  task_id?: number;
}

export default function CodeReviewPage() {
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('python');
  const [repoName, setRepoName] = useState('');
  const [filePath, setFilePath] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchingFile, setFetchingFile] = useState(false);
  const [result, setResult] = useState<CodeReviewResult | null>(null);
  const [history, setHistory] = useState<ReviewHistoryItem[]>([]);
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [error, setError] = useState('');

  const loadHistory = () => {
    api.get<ReviewHistoryItem[]>('/api/agent/reviews?limit=10')
      .then(({ data }) => setHistory(data))
      .catch(() => {});
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleLoadFromGitHub = async () => {
    if (!repoName.includes('/') || !filePath.trim()) {
      toast.error('Enter owner/repo and file path');
      return;
    }
    setFetchingFile(true);
    try {
      const [owner, repo] = repoName.trim().split('/');
      const { data } = await api.get(`/api/github/repositories/${owner}/${repo}/file?path=${encodeURIComponent(filePath.trim())}`);
      setCode(data.content || '');
      toast.success(`Loaded ${filePath}`);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Could not load file';
      toast.error(msg);
    } finally {
      setFetchingFile(false);
    }
  };

  const handleAnalyze = async () => {
    if (!code.trim()) { setError('Please enter code to review'); return; }
    setError('');
    setLoading(true);
    setResult(null);
    try {
      const { data } = await api.post<CodeReviewResult>('/api/agent/review', {
        code,
        language,
        repository_name: repoName.trim() || undefined,
        file_path: filePath.trim() || undefined,
      });
      setResult(data);
      loadHistory();
      toast.success('Code review complete!');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Review failed';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const filteredIssues = result?.issues?.filter(i =>
    severityFilter === 'all' || i.severity === severityFilter
  ) || [];

  const severityCounts = result?.issues?.reduce((acc, i) => {
    acc[i.severity] = (acc[i.severity] || 0) + 1;
    return acc;
  }, {} as Record<string, number>) || {};

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Code Review</h2>
        <p className="text-slate-500 dark:text-slate-400 text-sm">AI-powered analysis for bugs, security, performance, and best practices</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Input */}
        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-slate-900 dark:text-white font-semibold text-sm flex items-center gap-2">
              <FileCode className="w-4 h-4 text-violet-500" />
              Source Code
            </h3>
            <select
              value={language}
              onChange={e => setLanguage(e.target.value)}
              className="input w-auto text-xs py-1.5"
            >
              {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>

          {/* Optional GitHub file loader */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input
              type="text"
              value={repoName}
              onChange={e => setRepoName(e.target.value)}
              placeholder="owner/repo (optional)"
              className="input text-xs py-1.5 sm:col-span-2"
            />
            <input
              type="text"
              value={filePath}
              onChange={e => setFilePath(e.target.value)}
              placeholder="path/to/file.py"
              className="input text-xs py-1.5 sm:col-span-2"
            />
            <button
              type="button"
              onClick={handleLoadFromGitHub}
              disabled={fetchingFile}
              className="btn-secondary text-xs py-1.5 flex items-center justify-center gap-1"
            >
              {fetchingFile ? <Loader2 className="w-3 h-3 animate-spin" /> : <GitBranch className="w-3 h-3" />}
              Load
            </button>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
              <p className="text-red-600 dark:text-red-400 text-xs">{error}</p>
            </div>
          )}

          <textarea
            value={code}
            onChange={e => setCode(e.target.value)}
            placeholder={`Paste your ${language} code here...`}
            rows={16}
            className="input font-mono text-xs resize-none"
          />

          <button
            onClick={handleAnalyze}
            disabled={loading}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            {loading ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing...</>
            ) : (
              <><Play className="w-4 h-4" /> Analyze Code</>
            )}
          </button>
        </div>

        {/* Result */}
        <div className="space-y-4">
          {!result && !loading && (
            <div className="card flex flex-col items-center justify-center py-20 text-center">
              <Code2 className="w-10 h-10 text-slate-400 dark:text-slate-600 mb-3" />
              <p className="text-slate-600 dark:text-slate-400 text-sm">Paste code or load from GitHub and click Analyze</p>
              <p className="text-slate-400 dark:text-slate-600 text-xs mt-1">The agent checks for bugs, security issues, and best practices</p>
            </div>
          )}

          {loading && (
            <div className="card flex flex-col items-center justify-center py-20">
              <div className="w-10 h-10 border-2 border-violet-600/30 border-t-violet-600 rounded-full animate-spin mb-3" />
              <p className="text-slate-500 dark:text-slate-400 text-sm">Running AI analysis...</p>
            </div>
          )}

          {result && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
              {/* Summary */}
              <div className="card">
                <div className="flex items-start justify-between mb-3">
                  <h3 className="text-slate-900 dark:text-white font-semibold text-sm">Review Summary</h3>
                  {result.overall_score !== null && result.overall_score !== undefined && (
                    <div className="text-right">
                      <div className="text-2xl font-bold text-violet-500">{result.overall_score.toFixed(1)}</div>
                      <div className="text-xs text-slate-500">/ 10</div>
                    </div>
                  )}
                </div>
                <p className="text-slate-700 dark:text-slate-300 text-sm">{result.summary}</p>

                {/* Severity counts */}
                <div className="flex gap-2 mt-4 flex-wrap">
                  {(['all', 'critical', 'high', 'medium', 'low'] as const).map(s => (
                    <button
                      key={s}
                      onClick={() => setSeverityFilter(s)}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                        severityFilter === s
                          ? 'bg-violet-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {s === 'all' ? `All (${result.issues?.length || 0})` : `${s} (${severityCounts[s] || 0})`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Issues */}
              <div className="space-y-2">
                {filteredIssues.length === 0 ? (
                  <div className="card text-center py-8">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                    <p className="text-slate-500 text-sm">No {severityFilter !== 'all' ? severityFilter : ''} issues found</p>
                  </div>
                ) : (
                  filteredIssues.map(issue => <IssueCard key={issue.id || issue.title} issue={issue} />)
                )}
              </div>

              {result.task_id && <AgentExecutionTrace taskId={result.task_id} />}
            </motion.div>
          )}
        </div>
      </div>

      {/* Review History */}
      {history.length > 0 && (
        <div className="card space-y-3">
          <h3 className="text-slate-900 dark:text-white font-semibold text-sm flex items-center gap-2">
            <History className="w-4 h-4 text-violet-500" />
            Recent Review History
          </h3>
          <div className="grid md:grid-cols-2 gap-2">
            {history.map(item => (
              <button
                key={item.id}
                onClick={() => setResult({
                  task_id: item.task_id || 0,
                  review_id: item.id,
                  summary: item.summary || '',
                  overall_score: item.overall_score || 0,
                  issues: item.issues || [],
                  created_at: item.created_at,
                })}
                className="text-left p-3 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200 dark:border-[#1e2535] hover:border-violet-500/40 transition-all"
              >
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-mono text-violet-500">{item.language}</span>
                  <span className="text-slate-500">{new Date(item.created_at).toLocaleDateString()}</span>
                </div>
                <p className="text-slate-700 dark:text-slate-300 text-xs line-clamp-1">{item.summary}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
