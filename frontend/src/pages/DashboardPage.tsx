import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2, XCircle, Clock, Zap, GitBranch,
  Code2, Wrench, TestTube, AlertTriangle, TrendingUp,
  Activity, ArrowRight, ShieldAlert, Loader2, CircleDot
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { AgentTask, AgentStats } from '../types';

const TASK_TYPE_LABELS: Record<string, string> = {
  code_review: 'Code Review',
  build_diagnosis: 'Build Diagnosis',
  test_generation: 'Test Generation',
  incident_analysis: 'Incident Analysis',
  pr_analysis: 'PR Analysis',
};

const TASK_TYPE_ICONS: Record<string, typeof Code2> = {
  code_review: Code2,
  build_diagnosis: Wrench,
  test_generation: TestTube,
  incident_analysis: AlertTriangle,
  pr_analysis: GitBranch,
};

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    completed: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20',
    failed: 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20',
    running: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20',
    requires_approval: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20',
    pending: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${styles[status] || styles.pending}`}>
      {status.replace('_', ' ')}
    </span>
  );
}

function generateChartData(tasks: AgentTask[]) {
  const days: Record<string, { completed: number; failed: number }> = {};
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const key = d.toLocaleDateString('en', { month: 'short', day: 'numeric' });
    days[key] = { completed: 0, failed: 0 };
  }
  tasks.forEach(t => {
    const d = new Date(t.created_at);
    const key = d.toLocaleDateString('en', { month: 'short', day: 'numeric' });
    if (key in days) {
      if (t.status === 'completed') days[key].completed++;
      else if (t.status === 'failed') days[key].failed++;
    }
  });
  return Object.entries(days).map(([date, v]) => ({ date, ...v }));
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<AgentStats | null>(null);
  const [recentTasks, setRecentTasks] = useState<AgentTask[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [statsRes, activityRes] = await Promise.all([
          api.get<AgentStats>('/api/agent/stats'),
          api.get<AgentTask[]>('/api/agent/activity?limit=20'),
        ]);
        setStats(statsRes.data);
        setRecentTasks(activityRes.data);
      } catch {
        // show empty state
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const chartData = generateChartData(recentTasks);

  const statCards = [
    { label: 'Total Tasks Executed', value: stats?.total_tasks ?? 0, icon: Zap, color: 'text-violet-500 bg-violet-500/10' },
    { label: 'Successful Tasks', value: stats?.successful_tasks ?? 0, icon: CheckCircle2, color: 'text-emerald-500 bg-emerald-500/10' },
    { label: 'Issues Detected', value: stats?.issues_detected ?? 0, icon: AlertTriangle, color: 'text-amber-500 bg-amber-500/10' },
    { label: 'Connected Repositories', value: stats?.connected_repos ?? 0, icon: GitBranch, color: 'text-blue-500 bg-blue-500/10' },
  ];

  const agentStatuses = [
    { label: 'Idle', count: stats?.running_tasks === 0 ? 'Ready' : 0, icon: CircleDot, color: 'text-slate-400' },
    { label: 'Running', count: stats?.running_tasks ?? 0, icon: Loader2, color: 'text-blue-500' },
    { label: 'Completed', count: stats?.successful_tasks ?? 0, icon: CheckCircle2, color: 'text-emerald-500' },
    { label: 'Failed', count: stats?.failed_tasks ?? 0, icon: XCircle, color: 'text-red-500' },
    { label: 'Requires Approval', count: stats?.requires_approval_tasks ?? 0, icon: ShieldAlert, color: 'text-amber-500' },
  ];

  const QUICK_ACTIONS = [
    { label: 'Review Code', icon: Code2, path: '/code-review', color: 'from-violet-500 to-purple-600' },
    { label: 'Diagnose Build', icon: Wrench, path: '/build-diagnosis', color: 'from-orange-500 to-red-600' },
    { label: 'Generate Tests', icon: TestTube, path: '/test-generation', color: 'from-emerald-500 to-teal-600' },
    { label: 'Analyze Pull Request', icon: GitBranch, path: '/pull-requests', color: 'from-blue-500 to-cyan-600' },
  ];

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center h-full">
        <div className="w-8 h-8 border-2 border-violet-600/30 border-t-violet-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Welcome */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'},{' '}
            {user?.full_name?.split(' ')[0]}
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Here is the live status of your ForgeX engineering workspace
          </p>
        </div>
        {user?.is_demo && (
          <span className="text-xs px-3 py-1 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-400 border border-violet-500/20 font-medium">
            Demo Account · Real Database Isolation
          </span>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="card"
          >
            <div className="flex items-center justify-between mb-3">
              <p className="text-slate-500 dark:text-slate-400 text-xs font-medium">{card.label}</p>
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${card.color}`}>
                <card.icon className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{card.value}</p>
          </motion.div>
        ))}
      </div>

      {/* Agent Status Strip */}
      <div className="card py-4">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Agent Status
          </span>
          <div className="flex flex-wrap items-center gap-4">
            {agentStatuses.map(st => (
              <div key={st.label} className="flex items-center gap-1.5 text-xs">
                <st.icon className={`w-3.5 h-3.5 ${st.color}`} />
                <span className="text-slate-600 dark:text-slate-400">{st.label}:</span>
                <span className="font-semibold text-slate-900 dark:text-white">{st.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Chart */}
        <div className="lg:col-span-2 card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-slate-900 dark:text-white font-semibold text-sm">Task Execution</h3>
              <p className="text-slate-500 dark:text-slate-400 text-xs">Last 7 days</p>
            </div>
            <TrendingUp className="w-4 h-4 text-violet-500" />
          </div>
          {recentTasks.length === 0 ? (
            <div className="h-40 flex items-center justify-center">
              <div className="text-center">
                <Activity className="w-8 h-8 text-slate-400 dark:text-slate-600 mx-auto mb-2" />
                <p className="text-slate-500 text-sm">No task history yet</p>
                <p className="text-slate-400 dark:text-slate-600 text-xs mt-1">Start by using a quick action on the right</p>
              </div>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={160}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="gCompleted" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gFailed" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2535" opacity={0.3} />
                <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ background: '#131720', border: '1px solid #1e2535', borderRadius: 8, fontSize: 12, color: '#f1f5f9' }}
                  labelStyle={{ color: '#94a3b8' }}
                />
                <Area type="monotone" dataKey="completed" stroke="#8b5cf6" strokeWidth={2} fill="url(#gCompleted)" name="Completed" />
                <Area type="monotone" dataKey="failed" stroke="#ef4444" strokeWidth={2} fill="url(#gFailed)" name="Failed" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Quick Actions */}
        <div className="card">
          <h3 className="text-slate-900 dark:text-white font-semibold text-sm mb-4">Quick Actions</h3>
          <div className="space-y-2">
            {QUICK_ACTIONS.map(action => (
              <Link key={action.path} to={action.path}>
                <motion.div
                  whileHover={{ x: 4 }}
                  className="flex items-center gap-3 p-3 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-all group cursor-pointer"
                >
                  <div className={`w-8 h-8 bg-gradient-to-br ${action.color} rounded-lg flex items-center justify-center flex-shrink-0`}>
                    <action.icon className="w-4 h-4 text-white" />
                  </div>
                  <span className="text-slate-700 dark:text-slate-300 text-sm font-medium group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                    {action.label}
                  </span>
                  <ArrowRight className="w-3 h-3 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 ml-auto transition-colors" />
                </motion.div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-slate-900 dark:text-white font-semibold text-sm">Recent Activity</h3>
          <Link to="/activity" className="text-violet-600 dark:text-violet-400 text-xs hover:underline">View all →</Link>
        </div>
        {recentTasks.length === 0 ? (
          <div className="text-center py-8">
            <Clock className="w-8 h-8 text-slate-400 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-slate-500 text-sm">No activity yet</p>
            <p className="text-slate-400 dark:text-slate-600 text-xs mt-1">Your agent task history will appear here</p>
          </div>
        ) : (
          <div className="space-y-2">
            {recentTasks.slice(0, 8).map(task => {
              const Icon = TASK_TYPE_ICONS[task.task_type] || Activity;
              return (
                <div key={task.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/30 transition-all">
                  <div className="w-7 h-7 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Icon className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-slate-800 dark:text-slate-200 text-xs font-medium truncate">{task.task_description}</p>
                    <p className="text-slate-500 text-xs">{TASK_TYPE_LABELS[task.task_type] || task.task_type}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <StatusBadge status={task.status} />
                    <span className="text-slate-400 dark:text-slate-600 text-xs">{new Date(task.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
