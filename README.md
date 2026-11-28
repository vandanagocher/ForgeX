# ForgeX

**Beyond Code. Into Intelligence.**

ForgeX is an autonomous AI-powered developer workflow platform that helps software engineers automate repetitive engineering tasks including code review, pull request triage, failed-build diagnosis, unit test generation, and initial on-call incident response.

---

## Architecture & Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Lucide React, Recharts, Axios
- **Backend:** Python, FastAPI, SQLAlchemy, Pydantic, SQLite
- **AI Engine:** Groq API (configurable model via `GROQ_MODEL` environment variable)
- **Integrations:** GitHub REST API (via `httpx`), restricted `pytest` sandbox runner

---

## Features

- **Split-Screen Authentication & Multi-User Isolation:**
  - Animated technological canvas background with interactive network nodes.
  - Full registration, login, logout, bcrypt password hashing, and JWT authentication.
  - Two seeded demo accounts:
    - **Alex Morgan:** `alex@forgex.demo` / `ForgeX@123`
    - **Sarah Chen:** `sarah@forgex.demo` / `ForgeX@123`
  - Strict user-specific data isolation across tasks, reviews, repositories, and settings.
- **Dashboard & Monitoring:**
  - Live task statistics, agent status indicators (`Idle`, `Running`, `Completed`, `Failed`, `Requires Approval`), 7-day execution chart (Recharts), and recent activity feed.
- **GitHub Integration:**
  - Connect using a GitHub Personal Access Token (stored securely on the backend, never exposed to browser storage).
  - Search repositories, inspect branches, browse files/folders, view file contents, and view recent commits.
- **Autonomous Agent Workflows:**
  - **Code Review:** Paste code or load a file from GitHub; detects bugs, security vulnerabilities, performance issues, and best-practice violations with severity filters and copyable fixes.
  - **Pull Request Analysis:** Load open PRs, inspect modified files and diffs, and generate structured review recommendations (read-only; never auto-merges or auto-approves).
  - **Build Diagnosis:** Paste or upload `.log`/`.txt` build logs to identify error categories, root causes, suggested fixes, and regression test recommendations.
  - **Test Generation:** Generate `pytest` / `unittest` / `jest` test suites covering normal, edge, and failure cases, with a restricted Python `pytest` sandbox runner that blocks unsafe operations.
  - **Incident Assistant:** Triage server logs and stack traces with severity estimates, probable root cause, impact, immediate investigation steps, and safe recovery actions.
  - **Activity Logs:** Filter execution history by task type and status, and inspect step-by-step agent execution traces.
- **Light & Dark Mode:**
  - Persistent theme toggle in the top navigation bar and Settings page.

---

## Setup & Running Locally

### 1. Environment Configuration

Copy `.env.example` to `.env` in the `ForgeX` root directory and configure your keys:

```bash
cp .env.example .env
```

Key variables in `.env`:
- `SECRET_KEY` — JWT signing secret
- `GROQ_API_KEY` — Your Groq API key (required for AI analysis features)
- `GROQ_MODEL` — Groq model name (e.g., `openai/gpt-oss-120b` or `llama-3.3-70b-versatile`)
- `DATABASE_URL` — Defaults to `sqlite:///./forgex.db`

### 2. Backend Setup

```bash
cd ForgeX
python -m pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
```

On startup, the backend automatically initializes the SQLite database and seeds both demo accounts (`alex@forgex.demo` and `sarah@forgex.demo`).

### 3. Frontend Setup

```bash
cd ForgeX/frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### 4. Running Tests

```bash
cd ForgeX
python -m pytest tests/ -v
```
