from datetime import datetime
from typing import Optional, List, Dict, Any
from sqlalchemy.orm import Session
from ..models.task import AgentTask, AgentExecutionStep
from ..models.review import CodeReview, PullRequestAnalysis, GeneratedTest, IncidentReport
from ..models.github import ConnectedRepository
from ..services.groq_service import GroqAIService
from ..integrations.github import GitHubService
import logging

logger = logging.getLogger(__name__)

class AgentController:
    """Central autonomous agent controller for ForgeX."""
    
    def __init__(self, db: Session, user_id: int, model_override: Optional[str] = None):
        self.db = db
        self.user_id = user_id
        self.model_override = model_override
        self.ai = None  # Lazy init

    def _get_ai(self) -> GroqAIService:
        if self.ai is None:
            self.ai = GroqAIService(model_override=self.model_override)
        return self.ai

    def _get_github_token(self) -> Optional[str]:
        from ..models.github import UserSettings
        settings = self.db.query(UserSettings).filter(
            UserSettings.user_id == self.user_id
        ).first()
        return settings.github_token if settings else None

    def _create_task(self, task_type: str, description: str, input_data: Dict) -> AgentTask:
        task = AgentTask(
            user_id=self.user_id,
            task_type=task_type,
            task_description=description,
            status="pending",
            tools_used=[],
            input_data=input_data,
            output_data={},
            started_at=datetime.utcnow()
        )
        self.db.add(task)
        self.db.commit()
        self.db.refresh(task)
        return task

    def _add_step(self, task: AgentTask, step_num: int, name: str, description: str) -> AgentExecutionStep:
        step = AgentExecutionStep(
            task_id=task.id,
            step_number=step_num,
            step_name=name,
            description=description,
            status="running",
            started_at=datetime.utcnow()
        )
        self.db.add(step)
        # Update task status
        task.status = "running"
        self.db.commit()
        self.db.refresh(step)
        return step

    def _complete_step(self, step: AgentExecutionStep, result: Any, status: str = "completed"):
        step.status = status
        step.result = result if isinstance(result, (dict, list, str, int, float, bool)) else str(result)
        step.completed_at = datetime.utcnow()
        self.db.commit()

    def _fail_step(self, step: AgentExecutionStep, error: str):
        step.status = "failed"
        step.error_details = error
        step.completed_at = datetime.utcnow()
        self.db.commit()

    def _complete_task(self, task: AgentTask, output: Dict, tools_used: List[str], status: str = "completed"):
        task.status = status
        task.output_data = output
        task.tools_used = tools_used
        task.completed_at = datetime.utcnow()
        self.db.commit()

    def _fail_task(self, task: AgentTask, error: str):
        task.status = "failed"
        task.error_message = error
        task.completed_at = datetime.utcnow()
        self.db.commit()

    async def run_code_review(self, code: str, language: str, 
                               repository_name: Optional[str] = None,
                               file_path: Optional[str] = None) -> Dict[str, Any]:
        """Execute the code review workflow."""
        task = self._create_task(
            "code_review",
            f"Code review for {language} code" + (f" from {file_path}" if file_path else ""),
            {"language": language, "code_length": len(code), "repository_name": repository_name}
        )
        
        tools_used = ["groq_ai"]
        
        try:
            # Step 1: Classify and prepare
            step1 = self._add_step(task, 1, "Task Classification", 
                                    "Analyzing request and preparing review parameters")
            self._complete_step(step1, {
                "language": language,
                "code_lines": len(code.splitlines()),
                "repository": repository_name
            })

            # Step 2: Optionally fetch from GitHub
            actual_code = code
            if repository_name and file_path:
                step2 = self._add_step(task, 2, "Fetching Source File",
                                        f"Retrieving {file_path} from {repository_name}")
                token = self._get_github_token()
                if token:
                    try:
                        gh = GitHubService(token)
                        actual_code = await gh.get_file_content(repository_name, file_path)
                        tools_used.append("github_api")
                        self._complete_step(step2, {"fetched": True, "size": len(actual_code)})
                    except Exception as e:
                        self._complete_step(step2, {"fetched": False, "reason": str(e)}, "failed")
                        # Continue with pasted code
                else:
                    self._complete_step(step2, {"fetched": False, "reason": "No GitHub token configured"})

            # Step 3: AI Analysis
            step3 = self._add_step(task, 3, "AI Code Analysis",
                                    "Running Groq AI code review analysis")
            ai = self._get_ai()
            analysis = ai.analyze_code(actual_code, language)
            self._complete_step(step3, {
                "issues_found": len(analysis.get("issues", [])),
                "overall_score": analysis.get("overall_score")
            })

            # Step 4: Validate results
            step4 = self._add_step(task, 4, "Validating Results",
                                    "Validating AI analysis output")
            issues = analysis.get("issues", [])
            # Validate issues have required fields
            valid_issues = []
            for issue in issues:
                if isinstance(issue, dict) and issue.get("title") and issue.get("severity"):
                    valid_issues.append(issue)
            self._complete_step(step4, {"valid_issues": len(valid_issues)})

            # Step 5: Save to database
            step5 = self._add_step(task, 5, "Saving Review",
                                    "Storing review results in database")
            review = CodeReview(
                user_id=self.user_id,
                task_id=task.id,
                language=language,
                source_code=actual_code[:50000],  # Limit storage
                repository_name=repository_name,
                file_path=file_path,
                summary=analysis.get("summary", ""),
                issues=valid_issues,
                overall_score=analysis.get("overall_score")
            )
            self.db.add(review)
            self.db.commit()
            self.db.refresh(review)
            self._complete_step(step5, {"review_id": review.id})

            # Complete task
            output = {
                "review_id": review.id,
                "summary": analysis.get("summary"),
                "issues_count": len(valid_issues),
                "overall_score": analysis.get("overall_score")
            }
            self._complete_task(task, output, tools_used)
            
            return {
                "task_id": task.id,
                "review": review,
                "analysis": analysis
            }

        except ValueError as e:
            self._fail_task(task, str(e))
            raise
        except Exception as e:
            logger.error(f"Code review failed: {e}")
            self._fail_task(task, f"Internal error: {str(e)}")
            raise

    async def run_build_diagnosis(self, build_logs: str, 
                                   repository_name: Optional[str] = None) -> Dict[str, Any]:
        """Execute the build diagnosis workflow."""
        task = self._create_task(
            "build_diagnosis",
            f"Build failure diagnosis" + (f" for {repository_name}" if repository_name else ""),
            {"log_length": len(build_logs), "repository_name": repository_name}
        )
        
        tools_used = ["groq_ai"]
        
        try:
            step1 = self._add_step(task, 1, "Log Validation",
                                    "Validating and preprocessing build logs")
            if len(build_logs.strip()) < 20:
                self._fail_step(step1, "Logs too short to analyze")
                self._fail_task(task, "Build logs are too short to analyze")
                raise ValueError("Build logs are too short to analyze meaningfully")
            self._complete_step(step1, {"log_lines": len(build_logs.splitlines())})

            step2 = self._add_step(task, 2, "AI Log Analysis",
                                    "Running Groq AI analysis on build logs")
            ai = self._get_ai()
            analysis = ai.analyze_build_logs(build_logs, repository_name)
            self._complete_step(step2, {
                "error_category": analysis.get("error_category"),
                "confidence": analysis.get("confidence_level")
            })

            step3 = self._add_step(task, 3, "Generating Fix Suggestions",
                                    "Creating actionable fix recommendations")
            self._complete_step(step3, {"has_fix": bool(analysis.get("suggested_fix"))})

            step4 = self._add_step(task, 4, "Saving Diagnosis",
                                    "Storing diagnosis results")
            from ..models.build import BuildDiagnosis
            diagnosis = BuildDiagnosis(
                user_id=self.user_id,
                task_id=task.id,
                build_logs=build_logs[:50000],
                repository_name=repository_name,
                build_status=analysis.get("build_status", "failed"),
                error_category=analysis.get("error_category"),
                root_cause=analysis.get("root_cause"),
                suggested_fix=analysis.get("suggested_fix"),
                confidence_level=analysis.get("confidence_level"),
                relevant_log_section=analysis.get("relevant_log_section"),
                full_analysis=analysis
            )
            self.db.add(diagnosis)
            self.db.commit()
            self.db.refresh(diagnosis)
            self._complete_step(step4, {"diagnosis_id": diagnosis.id})

            self._complete_task(task, {"diagnosis_id": diagnosis.id, "analysis": analysis}, tools_used)
            
            return {
                "task_id": task.id,
                "diagnosis": diagnosis,
                "analysis": analysis
            }

        except ValueError:
            raise
        except Exception as e:
            logger.error(f"Build diagnosis failed: {e}")
            self._fail_task(task, f"Internal error: {str(e)}")
            raise

    async def run_test_generation(self, source_code: str, language: str = "python",
                                   framework: str = "pytest", repository_name: Optional[str] = None,
                                   file_path: Optional[str] = None) -> Dict[str, Any]:
        """Execute the test generation workflow."""
        task = self._create_task(
            "test_generation",
            f"Generate {framework} tests for {language} code",
            {"language": language, "framework": framework}
        )
        
        tools_used = ["groq_ai"]
        
        try:
            step1 = self._add_step(task, 1, "Code Analysis",
                                    "Analyzing source code structure")
            self._complete_step(step1, {"lines": len(source_code.splitlines())})

            step2 = self._add_step(task, 2, "AI Test Generation",
                                    "Generating comprehensive test suite with Groq AI")
            ai = self._get_ai()
            result = ai.generate_tests(source_code, language, framework)
            self._complete_step(step2, {
                "test_cases": len(result.get("test_cases", [])),
                "has_code": bool(result.get("generated_code"))
            })

            step3 = self._add_step(task, 3, "Validating Tests",
                                    "Checking generated test code for syntax errors")
            generated_code = result.get("generated_code", "")
            validation_ok = True
            if language == "python" and generated_code:
                import ast
                try:
                    ast.parse(generated_code)
                except SyntaxError as e:
                    validation_ok = False
                    logger.warning(f"Generated test has syntax error: {e}")
            self._complete_step(step3, {"valid": validation_ok})

            step4 = self._add_step(task, 4, "Saving Tests",
                                    "Storing generated tests in database")
            gen_test = GeneratedTest(
                user_id=self.user_id,
                task_id=task.id,
                source_code=source_code[:50000],
                language=language,
                framework=framework,
                generated_code=generated_code,
                test_cases=result.get("test_cases", [])
            )
            self.db.add(gen_test)
            self.db.commit()
            self.db.refresh(gen_test)
            self._complete_step(step4, {"test_id": gen_test.id})

            self._complete_task(task, {"test_id": gen_test.id}, tools_used)
            
            return {
                "task_id": task.id,
                "generated_test": gen_test,
                "analysis": result
            }

        except Exception as e:
            logger.error(f"Test generation failed: {e}")
            self._fail_task(task, str(e))
            raise

    async def run_incident_analysis(self, incident_text: str) -> Dict[str, Any]:
        """Execute the incident analysis workflow."""
        task = self._create_task(
            "incident_analysis",
            "Analyze system incident and generate response report",
            {"text_length": len(incident_text)}
        )
        
        tools_used = ["groq_ai"]
        
        try:
            step1 = self._add_step(task, 1, "Incident Triage",
                                    "Classifying incident type and initial assessment")
            self._complete_step(step1, {"text_lines": len(incident_text.splitlines())})

            step2 = self._add_step(task, 2, "Root Cause Analysis",
                                    "Performing deep root cause analysis with Groq AI")
            ai = self._get_ai()
            analysis = ai.analyze_incident(incident_text)
            self._complete_step(step2, {
                "severity": analysis.get("severity"),
                "has_root_cause": bool(analysis.get("root_cause"))
            })

            step3 = self._add_step(task, 3, "Response Planning",
                                    "Generating incident response and recovery plan")
            self._complete_step(step3, {
                "immediate_steps": len(analysis.get("immediate_steps", [])),
                "recovery_actions": len(analysis.get("recovery_actions", []))
            })

            step4 = self._add_step(task, 4, "Report Generation",
                                    "Compiling final incident report")
            report = IncidentReport(
                user_id=self.user_id,
                task_id=task.id,
                incident_text=incident_text[:50000],
                severity=analysis.get("severity"),
                root_cause=analysis.get("root_cause"),
                impact=analysis.get("impact"),
                immediate_steps=analysis.get("immediate_steps", []),
                recovery_actions=analysis.get("recovery_actions", []),
                prevention_measures=analysis.get("prevention_measures", []),
                full_report=analysis
            )
            self.db.add(report)
            self.db.commit()
            self.db.refresh(report)
            self._complete_step(step4, {"report_id": report.id})

            self._complete_task(task, {"report_id": report.id}, tools_used)
            
            return {
                "task_id": task.id,
                "report": report,
                "analysis": analysis
            }

        except Exception as e:
            logger.error(f"Incident analysis failed: {e}")
            self._fail_task(task, str(e))
            raise

    async def run_pr_analysis(self, repository_name: str, pr_number: int) -> Dict[str, Any]:
        """Execute the pull request analysis workflow."""
        task = self._create_task(
            "pr_analysis",
            f"Analyze PR #{pr_number} in {repository_name}",
            {"repository_name": repository_name, "pr_number": pr_number}
        )
        
        tools_used = ["github_api", "groq_ai"]
        
        try:
            step1 = self._add_step(task, 1, "GitHub Authentication",
                                    "Validating GitHub credentials")
            token = self._get_github_token()
            if not token:
                self._fail_step(step1, "No GitHub token configured")
                self._fail_task(task, "No GitHub token configured. Please add your token in Settings.")
                raise ValueError("No GitHub token configured")
            gh = GitHubService(token)
            await gh.validate_token()
            self._complete_step(step1, {"authenticated": True})

            step2 = self._add_step(task, 2, "Fetching PR Data",
                                    f"Retrieving PR #{pr_number} metadata and files")
            pr_data = await gh.get_pull_request(repository_name, pr_number)
            files_data = await gh.get_pr_files(repository_name, pr_number)
            self._complete_step(step2, {
                "pr_title": pr_data.get("title"),
                "files_changed": len(files_data)
            })

            step3 = self._add_step(task, 3, "Code Analysis",
                                    "Analyzing changed files and diffs")
            ai = self._get_ai()
            analysis = ai.analyze_pull_request(pr_data, files_data)
            self._complete_step(step3, {
                "recommendation": analysis.get("recommendation"),
                "findings": len(analysis.get("findings", []))
            })

            step4 = self._add_step(task, 4, "Generating Report",
                                    "Compiling pull request review report")
            pr_analysis = PullRequestAnalysis(
                user_id=self.user_id,
                task_id=task.id,
                repository_name=repository_name,
                pr_number=pr_number,
                pr_title=pr_data.get("title"),
                pr_url=pr_data.get("html_url"),
                summary=analysis.get("summary"),
                findings=analysis.get("findings", []),
                recommendation=analysis.get("recommendation")
            )
            self.db.add(pr_analysis)
            self.db.commit()
            self.db.refresh(pr_analysis)
            self._complete_step(step4, {"analysis_id": pr_analysis.id})

            self._complete_task(task, {"analysis_id": pr_analysis.id}, tools_used)
            
            return {
                "task_id": task.id,
                "pr_analysis": pr_analysis,
                "pr_data": pr_data,
                "analysis": analysis
            }

        except ValueError:
            raise
        except Exception as e:
            logger.error(f"PR analysis failed: {e}")
            self._fail_task(task, str(e))
            raise
