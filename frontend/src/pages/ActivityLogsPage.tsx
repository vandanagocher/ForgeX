import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Activity, RefreshCw, Clock, CheckCircle2, XCircle,
  Loader2, ShieldAlert, ChevronRight, Wrench
} from 'lucide-react';
import api from '../services/api';
import AgentExecutionTrace from '../components/AgentExecutionTrace';
import type { AgentTask } from '../types';

const TASK_TYPES = [
  { value: '', label: 'All Types' },
  { value: 'code_review', label: 'Code Review' },
  { value: 'pr_analysis', label: 'PR Analysis' },
  { value: 'build_diagnosis', label: 'Build Diagnosis' },
  { value: 'test_generation', label: 'Test Generation' },
  { value: 'incident_analysis', label: 'Incident Analysis' },
];

const STATUSES = [
  { value: '', label: 'All Statuses' },
  { value: 'completed', label: 'Completed' },
  { value: 'running', label: 'Running' },
  { value: 'failed', label: 'Failed' },
  { value: 'pending', label: 'Pending' },
  { value: 'requires_approval', label: 'Requires Approval' },
];

export default function ActivityLogsPage() {
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const [selectedTask, setSelectedTask] = useState<AgentTask | null>(null);
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter) params.append('task_type', typeFilter);
      if (statusFilter) params.append('status', statusFilter);
      params.append('limit', '50');
      const { data } = await api.get<AgentTask[]>(`/api/agent/tasks?${params.toString()}`);
      setTasks(data);
      if (data.length > 0 && !selectedTask) {
        setSelectedTask(data[0]);
      }
    } catch {
      // handled silently
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const statusIcon = (status: string) => {
    if (status === 'completed') return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
    if (status === 'failed') return <XCircle className="w-4 h-4 text-red-500" />;
    if (status === 'running') return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
    if (status === 'requires_approval') return <ShieldAlert className="w-4 h-4 text-amber-500" />;
    return <Clock className="w-4 h-4 text-slate-400" />;
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Activity Logs</h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm">
            Inspect autonomous agent executions, tools used, and step-by-step traces
          </p>
        </div>
        <button onClick={fetchTasks} disabled={loading} className="btn-secondary text-xs flex items-center gap-1.5">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="card flex flex-wrap gap-3 items-center py-4">
        <select
          value={typeFilter}
          onChange={e => setTypeFilter(e.target.value)}
          className="input w-auto text-xs py-2"
        >
          {TASK_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>

        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="input w-auto text-xs py-2"
        >
          {STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>

        <span className="text-xs text-slate-500 ml-auto">{tasks.length} execution(s)</span>
      </div>

      <div className="grid lg:grid-cols-5 gap-5">
        {/* Task List */}
        <div className="lg:col-span-2 space-y-2 max-h-[640px] overflow-y-auto pr-1">
          {loading ? (
            <div className="card flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 text-violet-500 animate-spin" />
            </div>
          ) : tasks.length === 0 ? (
            <div className="card text-center py-12">
              <Activity className="w-8 h-8 text-slate-400 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-slate-500 text-sm">No executions match these filters</p>
            </div>
          ) : (
            tasks.map(task => (
              <motion.button
                key={task.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                onClick={() => setSelectedTask(task)}
                className={`w-full text-left card p-4 transition-all hover:border-violet-500/40 ${
                  selectedTask?.id === task.id ? 'border-violet-500 ring-1 ring-violet-500/30' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {statusIcon(task.status)}
                    <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {task.task_description}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
                </div>
                <div className="flex items-center justify-between mt-2 text-[11px] text-slate-500">
                  <span className="font-mono">{task.task_type}</span>
                  <span>{new Date(task.created_at).toLocaleString()}</span>
                </div>
              </motion.button>
            ))
          )}
        </div>

        {/* Task Detail */}
        <div className="lg:col-span-3 space-y-4">
          {!selectedTask ? (
            <div className="card text-center py-16">
              <Clock className="w-8 h-8 text-slate-400 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-slate-500 text-sm">Select an execution to inspect its trace</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="card space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono text-violet-500">Task #{selectedTask.id} · {selectedTask.task_type}</span>
                    <h3 className="text-slate-900 dark:text-white font-semibold text-base mt-0.5">
                      {selectedTask.task_description}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-medium capitalize text-slate-700 dark:text-slate-300">
                    {statusIcon(selectedTask.status)}
                    {selectedTask.status}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 dark:bg-[#0d0f14] p-3 rounded-lg border border-slate-200 dark:border-[#1e2535]">
                  <div>
                    <span className="text-slate-500 block">Started</span>
                    <span className="text-slate-800 dark:text-slate-200">
                      {selectedTask.started_at ? new Date(selectedTask.started_at).toLocaleString() : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Completed</span>
                    <span className="text-slate-800 dark:text-slate-200">
                      {selectedTask.completed_at ? new Date(selectedTask.completed_at).toLocaleString() : '—'}
                    </span>
                  </div>
                </div>

                {selectedTask.tools_used?.length > 0 && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-slate-500 flex items-center gap-1">
                      <Wrench className="w-3.5 h-3.5" /> Tools:
                    </span>
                    {selectedTask.tools_used.map(tool => (
                      <span key={tool} className="text-xs font-mono px-2 py-0.5 rounded bg-violet-500/10 text-violet-600 dark:text-violet-400 border border-violet-500/20">
                        {tool}
                      </span>
                    ))}
                  </div>
                )}

                {selectedTask.error_message && (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-600 dark:text-red-400 font-mono">
                    {selectedTask.error_message}
                  </div>
                )}
              </div>

              <AgentExecutionTrace taskId={selectedTask.id} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
