import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  TestTube, Play, Copy, Download, CheckCircle2, XCircle,
  AlertCircle, Loader2, Shield, Terminal
} from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';
import AgentExecutionTrace from '../components/AgentExecutionTrace';
import type { TestGenerationResult } from '../types';

interface TestExecResult {
  status: string;
  return_code?: number;
  output: string;
  passed: number;
  failed: number;
  errors: number;
  success?: boolean;
  message?: string;
}

export default function TestGenerationPage() {
  const [sourceCode, setSourceCode] = useState('');
  const [language, setLanguage] = useState('python');
  const [framework, setFramework] = useState('pytest');
  const [loading, setLoading] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [result, setResult] = useState<TestGenerationResult | null>(null);
  const [execResult, setExecResult] = useState<TestExecResult | null>(null);
  const [error, setError] = useState('');

  const handleGenerate = async () => {
    setError('');
    if (!sourceCode.trim()) {
      setError('Please enter source code to generate tests.');
      return;
    }
    setLoading(true);
    setResult(null);
    setExecResult(null);
    try {
      const { data } = await api.post<TestGenerationResult>('/api/agent/generate-tests', {
        source_code: sourceCode,
        language,
        framework,
      });
      setResult(data);
      toast.success('Unit tests generated!');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Test generation failed';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleExecuteTests = async () => {
    if (!result?.generated_code) return;
    setExecuting(true);
    setExecResult(null);
    try {
      const { data } = await api.post<TestExecResult>('/api/agent/execute-tests', {
        test_code: result.generated_code,
        source_code: sourceCode,
      });
      setExecResult(data);
      if (data.status === 'rejected') {
        toast.error('Execution blocked by safety validator');
      } else if (data.success) {
        toast.success(`Tests passed (${data.passed} passed)`);
      } else {
        toast.error('Some tests failed or errored');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Test execution failed';
      toast.error(msg);
    } finally {
      setExecuting(false);
    }
  };

  const copyCode = () => {
    if (!result?.generated_code) return;
    navigator.clipboard.writeText(result.generated_code);
    toast.success('Test code copied!');
  };

  const downloadCode = () => {
    if (!result?.generated_code) return;
    const blob = new Blob([result.generated_code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `test_generated.${language === 'python' ? 'py' : 'test.ts'}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Test Generation</h2>
        <p className="text-slate-500 dark:text-slate-400 text-sm">
          Generate unit tests for normal, edge, and failure cases — and run them safely in a restricted sandbox
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Source Input */}
        <div className="card space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-slate-900 dark:text-white font-semibold text-sm flex items-center gap-2">
              <TestTube className="w-4 h-4 text-violet-500" />
              Source Code
            </h3>
            <div className="flex gap-2">
              <select
                value={language}
                onChange={e => setLanguage(e.target.value)}
                className="input w-auto text-xs py-1.5"
              >
                <option value="python">Python</option>
                <option value="typescript">TypeScript</option>
                <option value="javascript">JavaScript</option>
              </select>
              <select
                value={framework}
                onChange={e => setFramework(e.target.value)}
                className="input w-auto text-xs py-1.5"
              >
                <option value="pytest">pytest</option>
                <option value="unittest">unittest</option>
                <option value="jest">jest</option>
              </select>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
              <AlertCircle className="w-4 h-4 text-red-500 dark:text-red-400 flex-shrink-0" />
              <p className="text-red-600 dark:text-red-400 text-xs">{error}</p>
            </div>
          )}

          <textarea
            value={sourceCode}
            onChange={e => setSourceCode(e.target.value)}
            placeholder="Paste your Python functions or classes here..."
            rows={16}
            className="input font-mono text-xs resize-none"
          />

          <button
            onClick={handleGenerate}
            disabled={loading}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            {loading ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Generating Tests...</>
            ) : (
              <><Play className="w-4 h-4" /> Generate Tests</>
            )}
          </button>
        </div>

        {/* Output */}
        <div className="space-y-4">
          {!result && !loading && (
            <div className="card flex flex-col items-center justify-center py-20 text-center">
              <TestTube className="w-10 h-10 text-slate-400 dark:text-slate-600 mb-3" />
              <p className="text-slate-600 dark:text-slate-400 text-sm">Submit source code to generate unit tests</p>
              <p className="text-slate-400 dark:text-slate-600 text-xs mt-1">
                Includes normal cases, edge cases, and restricted Pytest execution
              </p>
            </div>
          )}

          {loading && (
            <div className="card flex flex-col items-center justify-center py-20">
              <div className="w-10 h-10 border-2 border-violet-600/30 border-t-violet-600 rounded-full animate-spin mb-3" />
              <p className="text-slate-500 dark:text-slate-400 text-sm">Generating test suite...</p>
            </div>
          )}

          {result && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
              <div className="card space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="text-slate-900 dark:text-white font-semibold text-sm">Generated Test Suite</h3>
                  <div className="flex items-center gap-2">
                    <button onClick={copyCode} className="btn-secondary text-xs py-1.5 px-2.5 flex items-center gap-1">
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </button>
                    <button onClick={downloadCode} className="btn-secondary text-xs py-1.5 px-2.5 flex items-center gap-1">
                      <Download className="w-3.5 h-3.5" /> Download
                    </button>
                    {language === 'python' && (
                      <button
                        onClick={handleExecuteTests}
                        disabled={executing}
                        className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
                      >
                        {executing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Shield className="w-3.5 h-3.5" />}
                        Run Safely
                      </button>
                    )}
                  </div>
                </div>

                {result.coverage_summary && (
                  <p className="text-slate-600 dark:text-slate-300 text-xs">{result.coverage_summary}</p>
                )}

                <pre className="bg-slate-900 text-emerald-300 rounded-lg p-3 text-xs font-mono overflow-x-auto max-h-72">
                  {result.generated_code}
                </pre>

                {execResult && (
                  <div className={`p-3 rounded-lg border space-y-2 ${
                    execResult.status === 'rejected' || !execResult.success
                      ? 'bg-red-500/10 border-red-500/20'
                      : 'bg-emerald-500/10 border-emerald-500/20'
                  }`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold flex items-center gap-1.5 text-slate-900 dark:text-white">
                        <Terminal className="w-3.5 h-3.5" />
                        Sandbox Execution: {execResult.status}
                      </span>
                      <div className="flex gap-3 text-xs">
                        <span className="text-emerald-500 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> {execResult.passed} passed
                        </span>
                        <span className="text-red-500 flex items-center gap-1">
                          <XCircle className="w-3 h-3" /> {execResult.failed} failed
                        </span>
                      </div>
                    </div>
                    {execResult.message && (
                      <p className="text-xs text-red-500 dark:text-red-400">{execResult.message}</p>
                    )}
                    {execResult.output && (
                      <pre className="bg-black/40 text-slate-200 rounded p-2 text-[11px] font-mono overflow-x-auto max-h-40">
                        {execResult.output}
                      </pre>
                    )}
                  </div>
                )}

                {result.test_cases?.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Test Cases ({result.test_cases.length})
                    </h4>
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {result.test_cases.map((tc, i) => (
                        <div key={i} className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200 dark:border-[#1e2535]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-violet-600 dark:text-violet-400">{tc.name}</span>
                            <span className="text-[11px] px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                              {tc.category}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{tc.description}</p>
                          <p className="text-[11px] text-slate-500 mt-1">Expected: {tc.expected_output}</p>
                        </div>
                      ))}
                    </div>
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
