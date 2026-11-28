import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, XCircle, Clock, Loader2, ShieldAlert, GitCommit } from 'lucide-react';
import api from '../services/api';
import type { ExecutionStep } from '../types';

const STATUS_STYLE: Record<string, { icon: typeof CheckCircle2; color: string; bg: string; label: string }> = {
  completed: { icon: CheckCircle2, color: 'text-emerald-500 dark:text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20', label: 'Completed' },
  running: { icon: Loader2, color: 'text-blue-500 dark:text-blue-400', bg: 'bg-blue-500/10 border-blue-500/20', label: 'Running' },
  failed: { icon: XCircle, color: 'text-red-500 dark:text-red-400', bg: 'bg-red-500/10 border-red-500/20', label: 'Failed' },
  requires_approval: { icon: ShieldAlert, color: 'text-amber-500 dark:text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20', label: 'Requires Approval' },
  pending: { icon: Clock, color: 'text-slate-400', bg: 'bg-slate-500/10 border-slate-500/20', label: 'Pending' },
};

export default function AgentExecutionTrace({ taskId }: { taskId: number }) {
  const [steps, setSteps] = useState<ExecutionStep[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get<ExecutionStep[]>(`/api/agent/tasks/${taskId}/steps`)
      .then(({ data }) => { if (active) setSteps(data); })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [taskId]);

  if (loading) {
    return (
      <div className="card flex items-center gap-2 text-slate-400 text-xs py-4">
        <Loader2 className="w-4 h-4 animate-spin text-violet-500" />
        Loading agent execution trace...
      </div>
    );
  }

  if (!steps.length) return null;

  return (
    <div className="card space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-slate-900 dark:text-white font-semibold text-sm flex items-center gap-2">
          <GitCommit className="w-4 h-4 text-violet-500" />
          Autonomous Agent Execution Trace
        </h4>
        <span className="text-xs text-slate-500">Task #{taskId}</span>
      </div>
      <div className="space-y-2">
        {steps.map((step, idx) => {
          const cfg = STATUS_STYLE[step.status] || STATUS_STYLE.pending;
          const Icon = cfg.icon;
          return (
            <motion.div
              key={step.id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200 dark:border-[#1e2535]"
            >
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center border flex-shrink-0 ${cfg.bg}`}>
                <Icon className={`w-3.5 h-3.5 ${cfg.color} ${step.status === 'running' ? 'animate-spin' : ''}`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-slate-900 dark:text-white text-xs font-semibold">
                    {step.step_number}. {step.step_name}
                  </p>
                  <span className={`text-[11px] font-medium ${cfg.color}`}>{cfg.label}</span>
                </div>
                {step.description && (
                  <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">{step.description}</p>
                )}
                {step.error_details && (
                  <p className="text-red-500 dark:text-red-400 text-xs mt-1 font-mono">{step.error_details}</p>
                )}
                {step.completed_at && (
                  <p className="text-slate-400 dark:text-slate-600 text-[11px] mt-1">
                    {new Date(step.completed_at).toLocaleTimeString()}
                  </p>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
