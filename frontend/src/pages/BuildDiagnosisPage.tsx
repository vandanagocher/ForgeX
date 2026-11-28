import { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Wrench, Play, Upload, AlertCircle, CheckCircle2,
  Loader2, FileText, ShieldCheck, Terminal
} from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';
import AgentExecutionTrace from '../components/AgentExecutionTrace';
import type { BuildDiagnosisResult } from '../types';

export default function BuildDiagnosisPage() {
  const [buildLogs, setBuildLogs] = useState('');
  const [repositoryName, setRepositoryName] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BuildDiagnosisResult | null>(null);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      toast.error('Log file must be under 1MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = ev.target?.result as string;
      setBuildLogs(content || '');
      toast.success(`Loaded ${file.name}`);
    };
    reader.readAsText(file);
  };

  const handleDiagnose = async () => {
    setError('');
    if (!buildLogs.trim()) {
      setError('Please paste build logs or upload a log file.');
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const { data } = await api.post<BuildDiagnosisResult>('/api/agent/diagnose', {
        build_logs: buildLogs,
        repository_name: repositoryName.trim() || undefined,
      });
      setResult(data);
      toast.success('Build diagnosis complete!');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Build diagnosis failed';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const confidenceBadge = (level?: string) => {
    const l = (level || 'medium').toLowerCase();
    if (l === 'high') return 'bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border-emerald-500/20';
    if (l === 'low') return 'bg-red-500/10 text-red-500 dark:text-red-400 border-red-500/20';
    return 'bg-amber-500/10 text-amber-500 dark:text-amber-400 border-amber-500/20';
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Build Diagnosis</h2>
        <p className="text-slate-500 dark:text-slate-400 text-sm">
          Diagnose CI/CD failures, identify root causes, and generate regression test recommendations
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Input */}
        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-slate-900 dark:text-white font-semibold text-sm flex items-center gap-2">
              <Terminal className="w-4 h-4 text-violet-500" />
              Build Logs
            </h3>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload .log/.txt
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".log,.txt,.out"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Repository (optional)
            </label>
            <input
              type="text"
              value={repositoryName}
              onChange={e => setRepositoryName(e.target.value)}
              placeholder="owner/repository"
              className="input text-xs"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
              <AlertCircle className="w-4 h-4 text-red-500 dark:text-red-400 flex-shrink-0" />
              <p className="text-red-600 dark:text-red-400 text-xs">{error}</p>
            </div>
          )}

          <textarea
            value={buildLogs}
            onChange={e => setBuildLogs(e.target.value)}
            placeholder="Paste your CI/CD, compiler, Docker, or pytest failure logs here..."
            rows={15}
            className="input font-mono text-xs resize-none"
          />

          <button
            onClick={handleDiagnose}
            disabled={loading}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            {loading ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Diagnosing Build...</>
            ) : (
              <><Play className="w-4 h-4" /> Diagnose Failure</>
            )}
          </button>
        </div>

        {/* Output */}
        <div className="space-y-4">
          {!result && !loading && (
            <div className="card flex flex-col items-center justify-center py-20 text-center">
              <Wrench className="w-10 h-10 text-slate-400 dark:text-slate-600 mb-3" />
              <p className="text-slate-600 dark:text-slate-400 text-sm">Paste build logs to start diagnosis</p>
              <p className="text-slate-400 dark:text-slate-600 text-xs mt-1">
                ForgeX extracts key errors, explains root causes, and suggests fixes
              </p>
            </div>
          )}

          {loading && (
            <div className="card flex flex-col items-center justify-center py-20">
              <div className="w-10 h-10 border-2 border-violet-600/30 border-t-violet-600 rounded-full animate-spin mb-3" />
              <p className="text-slate-500 dark:text-slate-400 text-sm">Analyzing build logs...</p>
            </div>
          )}

          {result && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
              <div className="card space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase border ${
                      result.build_status === 'passed'
                        ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                        : 'bg-red-500/10 text-red-500 border-red-500/20'
                    }`}>
                      {result.build_status || 'failed'}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-violet-500/10 text-violet-500 dark:text-violet-400 border border-violet-500/20">
                      {result.error_category || 'unknown'}
                    </span>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${confidenceBadge(result.confidence_level)}`}>
                    Confidence: {result.confidence_level || 'medium'}
                  </span>
                </div>

                {result.summary && (
                  <p className="text-slate-700 dark:text-slate-300 text-sm">{result.summary}</p>
                )}

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Root Cause
                  </h4>
                  <p className="text-slate-800 dark:text-slate-200 text-sm leading-relaxed">{result.root_cause}</p>
                </div>

                {result.relevant_log_section && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Relevant Log Section
                    </h4>
                    <pre className="bg-slate-900 text-red-300 rounded-lg p-3 text-xs font-mono overflow-x-auto">
                      {result.relevant_log_section}
                    </pre>
                  </div>
                )}

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Suggested Fix
                  </h4>
                  <p className="text-slate-800 dark:text-slate-200 text-sm whitespace-pre-wrap">{result.suggested_fix}</p>
                </div>

                {result.regression_tests?.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                      Recommended Regression Tests
                    </h4>
                    <ul className="space-y-1">
                      {result.regression_tests.map((t, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mt-0.5 flex-shrink-0" />
                          <span>{t}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {result.task_id && <AgentExecutionTrace taskId={result.task_id} />}
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
