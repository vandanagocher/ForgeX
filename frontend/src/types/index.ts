export interface User {
  id: number;
  full_name: string;
  email: string;
  is_active: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface Token {
  access_token: string;
  token_type: string;
}

export interface AgentTask {
  id: number;
  user_id: number;
  task_type: string;
  task_description: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'requires_approval';
  tools_used: string[];
  input_data: Record<string, unknown>;
  output_data: Record<string, unknown>;
  error_message?: string;
  started_at?: string;
  completed_at?: string;
  created_at: string;
}

export interface ExecutionStep {
  id: number;
  task_id: number;
  step_number: number;
  step_name: string;
  description?: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  result?: unknown;
  error_details?: string;
  started_at?: string;
  completed_at?: string;
}

export interface CodeIssue {
  id: string;
  title: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  category: string;
  line_reference?: string;
  code_snippet?: string;
  explanation: string;
  suggestion: string;
  corrected_code?: string;
}

export interface CodeReviewResult {
  task_id: number;
  review_id: number;
  summary: string;
  overall_score: number;
  issues: CodeIssue[];
  created_at: string;
}

export interface BuildDiagnosisResult {
  task_id: number;
  diagnosis_id: number;
  build_status: string;
  error_category: string;
  root_cause: string;
  suggested_fix: string;
  confidence_level: string;
  relevant_log_section: string;
  regression_tests: string[];
  summary: string;
  created_at: string;
}

export interface TestGenerationResult {
  task_id: number;
  test_id: number;
  generated_code: string;
  test_cases: Array<{
    name: string;
    description: string;
    input: string;
    expected_output: string;
    category: string;
  }>;
  coverage_summary: string;
  setup_instructions: string;
  created_at: string;
}

export interface IncidentResult {
  task_id: number;
  report_id: number;
  severity: string;
  root_cause: string;
  impact: string;
  immediate_steps: string[];
  recovery_actions: string[];
  prevention_measures: string[];
  timeline: string;
  affected_components: string[];
  summary: string;
  created_at: string;
}

export interface PRAnalysisResult {
  task_id: number;
  analysis_id: number;
  pr_title: string;
  pr_url: string;
  pr_author: string;
  summary: string;
  recommendation: 'approve' | 'request_changes' | 'comment';
  risk_level: string;
  findings: Array<{
    file: string;
    severity: string;
    category: string;
    description: string;
    suggestion: string;
  }>;
  positive_aspects: string[];
  concerns: string[];
  review_comment: string;
  created_at: string;
}

export interface AgentStats {
  total_tasks: number;
  successful_tasks: number;
  failed_tasks: number;
  running_tasks?: number;
  requires_approval_tasks?: number;
  issues_detected: number;
  connected_repos: number;
  github_connected: boolean;
}

export interface UserSettings {
  theme: 'light' | 'dark';
  notifications_enabled: boolean;
  groq_model_override?: string;
  has_github_token: boolean;
}
