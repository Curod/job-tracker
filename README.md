# Job Tracker

A job-search tracker: a board of applications moving through a hiring pipeline, follow-up reminders that appear when an application goes quiet, stats on which CV version gets replies, and AI tools that read a job ad and compare it with your CV.

I built it while job hunting, to track my own search and to practice building a multi-service system end to end.

![Board](docs/screenshots/board.png)

## What it does

- **Board:** every application in a column by stage (Applied, Screening, Interview, Offer, Rejected). Moves follow the pipeline rules: forward only, rejection from any active stage, Offer and Rejected are final.
- **Application page:** details, a notes timeline, reminders, contacts at the company, and the AI assistant.
- **Reminders:** a background worker adds a follow-up when an application has been quiet too long (7 days after applying, 5 in screening, 3 after an interview).
- **Stats:** pipeline counts and response rate per CV version.
- **AI assistant** (optional, needs an Anthropic API key):
  - *Job-post parser:* paste an ad, and the role and company are filled in.
  - *Fit analysis:* a score, where your CV matches, and the gaps.
  - *CV tailoring:* bullet points rewritten for the job, using only facts already in your CV.
  - *Interview prep:* likely technical and behavioral questions, and questions to ask them.

| Application page with AI fit analysis | Stats |
|---|---|
| ![Application](docs/screenshots/application-ai.png) | ![Stats](docs/screenshots/stats.png) |

## Architecture

```
Browser ──► Caddy (web) ──┬──► static React app
                          └──► /api/* ──► Node.js API ──► PostgreSQL ◄── Java worker
                                              │
                                              └──► Python AI service ──► Claude API
```

| Part | Stack | Responsibility |
|---|---|---|
| `web/` | React, TypeScript, Vite, TanStack Query, React Router, Tailwind | The UI. Talks only to the Node API. |
| `api/` | Node.js, TypeScript, Express 5, Drizzle ORM, Zod | REST API, sessions, authorization, owns the database schema and migrations. |
| `ai-service/` | Python, FastAPI, Pydantic, Anthropic SDK | The four AI agents. Internal: only the API can call it. |
| `worker/` | Java 21, JDBC | Scheduled job: follow-up reminders, expired-session cleanup. |
| `docker-compose.yml` | Docker, Caddy, PostgreSQL 18 | Runs everything; Caddy serves the app and handles HTTPS. |

Design decisions and their trade-offs are written up in [docs/architecture.md](docs/architecture.md).

## Run it locally

You need Docker, Node.js 24, and (for the AI service and worker) Python 3.12+ and Java 21.

```bash
cp .env.example .env          # then fill in the passwords (openssl rand -hex 16)
```

**Everything in Docker:**

```bash
docker compose --profile app up -d --build
```

Open http://localhost:8080. Without `ANTHROPIC_API_KEY` the app works fully, with the AI tools switched off.

**For development** (hot reload), run the database in Docker and the services directly:

```bash
docker compose up -d                                   # PostgreSQL only
cd api && npm install && npm run db:migrate && npm run dev     # http://localhost:3000
cd web && npm install && npm run dev                            # http://localhost:5173
cd ai-service && python3 -m venv .venv && . .venv/bin/activate \
  && pip install -r requirements-dev.txt && uvicorn app.main:app --reload --port 8000
cd worker && mvn package -DskipTests \
  && DATABASE_URL=postgres://... WORKER_RUN_ONCE=true java -jar target/reminders-worker.jar
```

## Tests

| Part | Command | What it covers |
|---|---|---|
| API | `cd api && npm test` | Integration tests against a real PostgreSQL test database: every route, ownership (no user can reach another's data), sessions, rate limiting, a concurrency test for status changes. |
| Frontend | `cd web && npm test` | Components with a mocked API (MSW): login/logout flow, board moves, forms, error messages. |
| AI service | `cd ai-service && pytest` | Agents with a fake model; the real client against a local stand-in for the Claude API. |
| Worker | `cd worker && mvn test` | Policy unit tests; integration tests on a database built from the API's migrations. |

GitHub Actions runs all four suites, lint and type checks, and builds the Docker images on every push and pull request.

## Deploy

See [docs/deploy.md](docs/deploy.md): one small Linux server, Docker Compose, and a domain name. Caddy gets the HTTPS certificate automatically.
