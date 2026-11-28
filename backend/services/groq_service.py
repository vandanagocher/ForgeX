from groq import Groq
from typing import Optional, List, Dict, Any
import json
import re
from ..config import settings

class GroqAIService:
    def __init__(self, model_override: Optional[str] = None):
        if not settings.GROQ_API_KEY:
            raise ValueError("GROQ_API_KEY is not configured. Please set it in your .env file.")
        self.client = Groq(api_key=settings.GROQ_API_KEY)
        self.model = model_override or settings.GROQ_MODEL

    def _chat(self, messages: List[Dict], temperature: float = 0.3, max_tokens: int = 4096) -> str:
        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
            )
            content = response.choices[0].message.content
            if not content:
                raise ValueError("Groq AI returned an empty response.")
            return content
        except ValueError:
            raise
        except Exception as e:
            err_str = str(e).lower()
            if "401" in err_str or "invalid api key" in err_str or "authentication" in err_str:
                raise ValueError("Invalid Groq API key. Please check your GROQ_API_KEY configuration.")
            if "429" in err_str or "rate limit" in err_str:
                raise ValueError("Groq AI rate limit reached. Please wait a moment and try again.")
            if "timeout" in err_str or "timed out" in err_str:
                raise ValueError("Groq AI request timed out. Please try again.")
            raise ValueError(f"Groq AI service error: {str(e)}")

    def _parse_json_response(self, text: str) -> Any:
        """Extract JSON from AI response, handling markdown code blocks."""
        # Try direct parse
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            pass
        # Extract from markdown code block
        json_match = re.search(r'```(?:json)?\s*([\s\S]*?)\s*```', text)
        if json_match:
            try:
                return json.loads(json_match.group(1))
            except json.JSONDecodeError:
                pass
        # Try to find JSON object/array
        obj_match = re.search(r'(\{[\s\S]*\}|\[[\s\S]*\])', text)
        if obj_match:
            try:
                return json.loads(obj_match.group(1))
            except json.JSONDecodeError:
                pass
        raise ValueError(f"Could not parse AI response as JSON: {text[:200]}")

    def analyze_code(self, code: str, language: str) -> Dict[str, Any]:
        """Perform comprehensive code review."""
        system_prompt = """You are an expert code reviewer. Analyze the provided code and return a JSON response.
        
Your response MUST be valid JSON with this exact structure:
{
  "summary": "Overall review summary in 2-3 sentences",
  "overall_score": 7.5,
  "issues": [
    {
      "id": "issue-1",
      "title": "Issue title",
      "severity": "critical|high|medium|low",
      "category": "bug|security|performance|style|best_practice",
      "line_reference": "line 5-10 or specific line",
      "code_snippet": "relevant code that has the issue",
      "explanation": "Why this is an issue",
      "suggestion": "How to fix it",
      "corrected_code": "The corrected code snippet"
    }
  ]
}

Severity levels:
- critical: Causes crashes, data loss, or security breaches
- high: Serious bugs, major security risks, significant performance issues  
- medium: Logic errors, minor security concerns, performance problems
- low: Style issues, minor best practice violations, documentation

Be thorough but accurate. Only report real issues, not invented ones."""

        user_message = f"Review this {language} code:\n\n```{language}\n{code}\n```"
        
        response = self._chat([
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message}
        ])
        
        return self._parse_json_response(response)

    def analyze_build_logs(self, logs: str, repository_name: Optional[str] = None) -> Dict[str, Any]:
        """Diagnose build failures from logs."""
        system_prompt = """You are an expert DevOps engineer specializing in build failure diagnosis.
        
Analyze the build logs and return a JSON response with this exact structure:
{
  "build_status": "failed|warning|passed",
  "error_category": "compilation_error|test_failure|dependency_error|configuration_error|environment_error|timeout|unknown",
  "root_cause": "Detailed explanation of the root cause",
  "relevant_log_section": "The key log lines that indicate the error",
  "suggested_fix": "Step-by-step fix instructions",
  "corrected_code": "If applicable, the corrected code or config",
  "confidence_level": "high|medium|low",
  "regression_tests": ["Test 1 to prevent recurrence", "Test 2"],
  "summary": "Brief one-paragraph summary of the issue and fix"
}

Be specific about line numbers, error codes, and package names when visible in the logs."""

        repo_context = f"Repository: {repository_name}" if repository_name else ""
        user_message = f"{repo_context}\n\nBuild logs:\n\n{logs[:8000]}"
        
        response = self._chat([
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message}
        ])
        
        return self._parse_json_response(response)

    def generate_tests(self, code: str, language: str = "python", framework: str = "pytest") -> Dict[str, Any]:
        """Generate unit tests for the given code."""
        system_prompt = f"""You are an expert {language} developer specializing in writing comprehensive tests.

Generate {framework} tests for the provided code and return a JSON response:
{{
  "generated_code": "Complete test file content as a string",
  "test_cases": [
    {{
      "name": "test_function_name",
      "description": "What this test verifies",
      "input": "What input is used",
      "expected_output": "Expected result",
      "category": "normal|edge_case|error_case"
    }}
  ],
  "coverage_summary": "What scenarios are covered",
  "setup_instructions": "Any setup needed to run the tests"
}}

Requirements:
- Generate real, executable {framework} tests
- Cover normal cases, edge cases, and error scenarios
- Include proper imports and fixtures
- Use meaningful test names (test_<function>_<scenario>)
- Add docstrings to tests
- Handle both sync and async functions appropriately"""

        user_message = f"Generate tests for this {language} code:\n\n```{language}\n{code}\n```"
        
        response = self._chat([
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message}
        ], max_tokens=8192)
        
        return self._parse_json_response(response)

    def analyze_incident(self, incident_text: str) -> Dict[str, Any]:
        """Analyze an incident report."""
        system_prompt = """You are a senior Site Reliability Engineer (SRE) specializing in incident analysis.

Analyze the incident and return a JSON response:
{
  "severity": "critical|high|medium|low",
  "root_cause": "Detailed root cause analysis",
  "impact": "Description of the impact on users and systems",
  "immediate_steps": [
    "Immediate action 1",
    "Immediate action 2"
  ],
  "recovery_actions": [
    "Recovery step 1",
    "Recovery step 2"
  ],
  "prevention_measures": [
    "Prevention measure 1",
    "Prevention measure 2"
  ],
  "timeline": "Estimated timeline for resolution",
  "affected_components": ["component1", "component2"],
  "summary": "Executive summary of the incident"
}

Severity:
- critical: Service completely down, data loss occurring
- high: Major functionality impaired, significant user impact
- medium: Partial functionality affected, workaround available
- low: Minor issue, minimal user impact

Do NOT suggest destructive recovery actions. Focus on safe investigation and recovery."""

        response = self._chat([
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": f"Analyze this incident:\n\n{incident_text[:6000]}"}
        ])
        
        return self._parse_json_response(response)

    def analyze_pull_request(self, pr_data: Dict, files_data: List[Dict]) -> Dict[str, Any]:
        """Analyze a pull request."""
        system_prompt = """You are an expert code reviewer analyzing a GitHub Pull Request.

Analyze the PR and return a JSON response:
{
  "summary": "Overall PR summary",
  "recommendation": "approve|request_changes|comment",
  "risk_level": "low|medium|high",
  "findings": [
    {
      "file": "path/to/file.py",
      "severity": "critical|high|medium|low",
      "category": "bug|security|performance|style|logic",
      "description": "What was found",
      "suggestion": "How to fix it"
    }
  ],
  "positive_aspects": ["Good thing 1", "Good thing 2"],
  "concerns": ["Concern 1", "Concern 2"],
  "review_comment": "Detailed review comment to post"
}

IMPORTANT: Never suggest approving, merging, or pushing changes automatically."""

        # Build context
        pr_context = f"""PR #{pr_data.get('number')}: {pr_data.get('title')}
Description: {pr_data.get('body', 'No description')[:500]}
Author: {pr_data.get('user', {}).get('login')}
Base branch: {pr_data.get('base', {}).get('ref')} -> {pr_data.get('head', {}).get('ref')}
Files changed: {len(files_data)}
"""
        
        files_context = ""
        for f in files_data[:10]:  # Limit to 10 files
            files_context += f"\n--- {f.get('filename')} (+{f.get('additions')} -{f.get('deletions')}) ---\n"
            patch = f.get('patch', '')
            if patch:
                files_context += patch[:2000] + "\n"

        user_message = f"{pr_context}\n\nChanged files:\n{files_context}"
        
        response = self._chat([
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message}
        ], max_tokens=6000)
        
        return self._parse_json_response(response)
