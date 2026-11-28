import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle, Play, AlertCircle, Loader2, ShieldAlert,
  CheckCircle2, Activity, Clock, Server
} from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';
import AgentExecutionTrace from '../components/AgentExecutionTrace';
import type { IncidentResult } from '../types';

const SEVERITY_BADGE: Record<string, string> = {
  critical: 'bg-red-500/10 text-red-500 dark:text-red-400 border-red-500/30',
  high: 'bg-orange-500/10 text-orange-500 dark:text-orange-400 border-orange-500/30',
  medium: 'bg-amber-500/10 text-amber-500 dark:text-amber-400 border-amber-500/30',
  low: 'bg-blue-500/10 text-blue-500 dark:text-blue-400 border-blue-500/30',
};

export default function IncidentAssistantPage() {
  const [incidentText, setIncidentText] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<IncidentResult | null>(null);
  const [error, setError] = useState('');

  const handleAnalyze = async () => {
    setError('');
    if (!incidentText.trim()) {
      setError('Please enter server logs, stack traces, or an incident description.');
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const { data } = await api.post<IncidentResult>('/api/agent/analyze-incident', {
        incident_text: incidentText,
      });
      setResult(data);
      toast.success('Incident analysis complete!');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Incident analysis failed';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Incident Assistant</h2>
        <p className="text-slate-500 dark:text-slate-400 text-sm">
          Initial on-call triage: analyze stack traces, estimate severity, and get safe investigation & recovery steps
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Input */}
        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-slate-900 dark:text-white font-semibold text-sm flex items-center gap-2">
              <Server className="w-4 h-4 text-violet-500" />
              Server Logs / Exception Trace
            </h3>
            <span className="text-[11px] text-slate-500 flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
              Read-only safe triage
            </span>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
              <AlertCircle className="w-4 h-4 text-red-500 dark:text-red-400 flex-shrink-0" />
              <p className="text-red-600 dark:text-red-400 text-xs">{error}</p>
            </div>
          )}

          <textarea
            value={incidentText}
            onChange={e => setIncidentText(e.target.value)}
            placeholder="Paste application exceptions, 502/504 error logs, OOM traces, or outage symptoms..."
            rows={17}
            className="input font-mono text-xs resize-none"
          />

          <button
            onClick={handleAnalyze}
            disabled={loading}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            {loading ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing Incident...</>
            ) : (
              <><Play className="w-4 h-4" /> Analyze Incident</>
            )}
          </button>
        </div>

        {/* Report */}
        <div className="space-y-4">
          {!result && !loading && (
            <div className="card flex flex-col items-center justify-center py-20 text-center">
              <AlertTriangle className="w-10 h-10 text-slate-400 dark:text-slate-600 mb-3" />
              <p className="text-slate-600 dark:text-slate-400 text-sm">Submit an incident trace to generate a triage report</p>
              <p className="text-slate-400 dark:text-slate-600 text-xs mt-1">
                ForgeX never runs destructive recovery commands automatically
              </p>
            </div>
          )}

          {loading && (
            <div className="card flex flex-col items-center justify-center py-20">
              <div className="w-10 h-10 border-2 border-violet-600/30 border-t-violet-600 rounded-full animate-spin mb-3" />
              <p className="text-slate-500 dark:text-slate-400 text-sm">Triaging incident...</p>
            </div>
          )}

          {result && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
              <div className="card space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase border ${SEVERITY_BADGE[result.severity?.toLowerCase() || 'medium'] || SEVERITY_BADGE.medium}`}>
                    Severity: {result.severity || 'medium'}
                  </span>
                  {result.timeline && (
                    <span className="text-xs text-slate-500 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> Est. Resolution: {result.timeline}
                    </span>
                  )}
                </div>

                {result.summary && (
                  <p className="text-slate-700 dark:text-slate-300 text-sm">{result.summary}</p>
                )}

                {result.affected_components?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {result.affected_components.map((c, i) => (
                      <span key={i} className="text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono">
                        {c}
                      </span>
                    ))}
                  </div>
                )}

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Probable Root Cause
                  </h4>
                  <p className="text-slate-800 dark:text-slate-200 text-sm">{result.root_cause}</p>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Potential Impact
                  </h4>
                  <p className="text-slate-800 dark:text-slate-200 text-sm">{result.impact}</p>
                </div>

                {result.immediate_steps?.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-blue-500" />
                      Immediate Investigation Steps
                    </h4>
                    <ol className="list-decimal list-inside space-y-1 text-sm text-slate-700 dark:text-slate-300">
                      {result.immediate_steps.map((s, i) => <li key={i}>{s}</li>)}
                    </ol>
                  </div>
                )}

                {result.recovery_actions?.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      Recommended Recovery Actions
                    </h4>
                    <ul className="space-y-1 text-sm text-slate-700 dark:text-slate-300">
                      {result.recovery_actions.map((a, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-emerald-500 mt-0.5">•</span>
                          <span>{a}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.prevention_measures?.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                      Prevention Measures
                    </h4>
                    <ul className="space-y-1 text-sm text-slate-700 dark:text-slate-300">
                      {result.prevention_measures.map((p, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-violet-500 mt-0.5">•</span>
                          <span>{p}</span>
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
