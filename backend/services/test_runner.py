import subprocess
import sys
import tempfile
import os
import ast
import re
from typing import Dict, Any

class TestExecutionService:
    """Safely execute generated pytest tests in a restricted environment."""
    
    MAX_EXECUTION_TIME = 30  # seconds
    
    def _validate_code_safety(self, code: str) -> bool:
        """Check for dangerous operations in test code."""
        dangerous_patterns = [
            r'\bos\.system\b', r'\bsubprocess\b', r'\beval\b', r'\bexec\b',
            r'\b__import__\b', r'\bopen\s*\(', r'\bshutil\b', r'\bsocket\b',
            r'\bhttp[s]?\b', r'\brequests\b', r'\bhttpx\b',
            r'rm\s+-rf', r'del\s+/', r'format\s*c:',
        ]
        for pattern in dangerous_patterns:
            if re.search(pattern, code, re.IGNORECASE):
                return False
        
        # Try to parse as valid Python
        try:
            ast.parse(code)
        except SyntaxError:
            return False
            
        return True
    
    def execute_tests(self, test_code: str, source_code: str = None) -> Dict[str, Any]:
        """Execute test code safely."""
        if not self._validate_code_safety(test_code):
            return {
                "status": "rejected",
                "message": "Test code contains potentially unsafe operations and was not executed.",
                "output": "",
                "passed": 0,
                "failed": 0,
                "errors": []
            }
        
        with tempfile.TemporaryDirectory() as tmpdir:
            # Write source code if provided
            if source_code:
                source_path = os.path.join(tmpdir, "source_module.py")
                with open(source_path, "w") as f:
                    f.write(source_code)
            
            # Write test code
            test_path = os.path.join(tmpdir, "test_generated.py")
            with open(test_path, "w") as f:
                f.write(test_code)
            
            try:
                result = subprocess.run(
                    [sys.executable, "-m", "pytest", test_path, "-v", "--tb=short", "--no-header"],
                    capture_output=True,
                    text=True,
                    timeout=self.MAX_EXECUTION_TIME,
                    cwd=tmpdir,
                    env={**os.environ, "PYTHONPATH": tmpdir}
                )
                
                output = result.stdout + result.stderr
                
                # Parse results
                passed = len(re.findall(r'\bPASSED\b', output))
                failed = len(re.findall(r'\bFAILED\b', output))
                errors = len(re.findall(r'\bERROR\b', output))
                
                return {
                    "status": "completed",
                    "return_code": result.returncode,
                    "output": output[:5000],  # Limit output
                    "passed": passed,
                    "failed": failed,
                    "errors": errors,
                    "success": result.returncode == 0
                }
            except subprocess.TimeoutExpired:
                return {
                    "status": "timeout",
                    "message": f"Test execution timed out after {self.MAX_EXECUTION_TIME} seconds",
                    "output": "",
                    "passed": 0,
                    "failed": 0,
                    "errors": 1
                }
            except Exception as e:
                return {
                    "status": "error",
                    "message": str(e),
                    "output": "",
                    "passed": 0,
                    "failed": 0,
                    "errors": 1
                }
