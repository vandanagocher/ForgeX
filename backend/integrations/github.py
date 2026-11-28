import httpx
from typing import Optional, List, Dict, Any
from ..config import settings

class GitHubService:
    def __init__(self, token: str):
        self.token = token
        self.base_url = settings.GITHUB_API_BASE_URL
        self.headers = {
            "Authorization": f"token {token}",
            "Accept": "application/vnd.github.v3+json",
            "X-GitHub-Api-Version": "2022-11-28"
        }

    async def validate_token(self) -> Dict[str, Any]:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(f"{self.base_url}/user", headers=self.headers)
            if resp.status_code == 401:
                raise ValueError("Invalid GitHub token - authentication failed")
            if resp.status_code == 403:
                raise ValueError("GitHub token has insufficient permissions")
            resp.raise_for_status()
            return resp.json()

    async def get_repositories(self) -> List[Dict[str, Any]]:
        repos = []
        page = 1
        async with httpx.AsyncClient(timeout=15.0) as client:
            while True:
                resp = await client.get(
                    f"{self.base_url}/user/repos",
                    headers=self.headers,
                    params={"per_page": 100, "page": page, "sort": "updated"}
                )
                if resp.status_code == 403:
                    if "rate limit" in resp.text.lower():
                        raise ValueError("GitHub API rate limit exceeded. Please try again later.")
                    raise ValueError("Access denied. Check token permissions.")
                resp.raise_for_status()
                data = resp.json()
                if not data:
                    break
                repos.extend(data)
                page += 1
                if page > 5:  # Max 500 repos
                    break
        return repos

    async def get_repository(self, repo_full_name: str) -> Dict[str, Any]:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(f"{self.base_url}/repos/{repo_full_name}", headers=self.headers)
            if resp.status_code == 404:
                raise ValueError(f"Repository '{repo_full_name}' not found or not accessible")
            if resp.status_code == 403:
                raise ValueError("Access denied to this repository")
            resp.raise_for_status()
            return resp.json()

    async def get_branches(self, repo_full_name: str) -> List[Dict[str, Any]]:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                f"{self.base_url}/repos/{repo_full_name}/branches",
                headers=self.headers,
                params={"per_page": 50}
            )
            resp.raise_for_status()
            return resp.json()

    async def get_contents(self, repo_full_name: str, path: str = "", ref: str = None) -> List[Dict[str, Any]]:
        params = {}
        if ref:
            params["ref"] = ref
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                f"{self.base_url}/repos/{repo_full_name}/contents/{path}",
                headers=self.headers,
                params=params
            )
            if resp.status_code == 404:
                raise ValueError(f"Path '{path}' not found in repository")
            resp.raise_for_status()
            return resp.json()

    async def get_file_content(self, repo_full_name: str, path: str, ref: str = None) -> str:
        import base64
        params = {}
        if ref:
            params["ref"] = ref
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                f"{self.base_url}/repos/{repo_full_name}/contents/{path}",
                headers=self.headers,
                params=params
            )
            if resp.status_code == 404:
                raise ValueError(f"File '{path}' not found")
            resp.raise_for_status()
            data = resp.json()
            if isinstance(data, list):
                raise ValueError(f"'{path}' is a directory, not a file")
            if data.get("encoding") == "base64":
                content = base64.b64decode(data["content"]).decode("utf-8", errors="replace")
                return content
            return data.get("content", "")

    async def get_commits(self, repo_full_name: str, per_page: int = 10) -> List[Dict[str, Any]]:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                f"{self.base_url}/repos/{repo_full_name}/commits",
                headers=self.headers,
                params={"per_page": per_page}
            )
            resp.raise_for_status()
            return resp.json()

    async def get_pull_requests(self, repo_full_name: str, state: str = "open") -> List[Dict[str, Any]]:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                f"{self.base_url}/repos/{repo_full_name}/pulls",
                headers=self.headers,
                params={"state": state, "per_page": 50}
            )
            if resp.status_code == 403:
                raise ValueError("Access denied to pull requests. Check repository permissions.")
            resp.raise_for_status()
            return resp.json()

    async def get_pull_request(self, repo_full_name: str, pr_number: int) -> Dict[str, Any]:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                f"{self.base_url}/repos/{repo_full_name}/pulls/{pr_number}",
                headers=self.headers
            )
            if resp.status_code == 404:
                raise ValueError(f"Pull request #{pr_number} not found")
            resp.raise_for_status()
            return resp.json()

    async def get_pr_files(self, repo_full_name: str, pr_number: int) -> List[Dict[str, Any]]:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                f"{self.base_url}/repos/{repo_full_name}/pulls/{pr_number}/files",
                headers=self.headers,
                params={"per_page": 100}
            )
            resp.raise_for_status()
            return resp.json()
