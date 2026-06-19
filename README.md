# Autonomous E-commerce Returns Optimizer

A CrewAI-powered, 5-agent pipeline that classifies, fraud-checks, routes, and
communicates outcomes for e-commerce return requests — fully mocked, zero
external integrations, runs on SQLite out of the box.

## Quick start (backend)

```bash
cd backend
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

pip install -r requirements.txt

cp .env.example .env
# edit .env and paste in a real OPENAI_API_KEY

uvicorn main:app --reload --port 8000
```

The app seeds 15 mock customers, ~60 mock orders, and ~20 historical mock
returns (including 3 deliberate "serial returner" customers) automatically
on first startup — no setup scripts to run.

> **Python 3.12 note:** if `pip install -r requirements.txt` ever fails with
> `ModuleNotFoundError: No module named 'pkg_resources'`, run
> `pip install setuptools` first, then retry. This is a known Python
> 3.12+/CrewAI interaction, not a bug in this project.

Visit `http://localhost:8000/docs` for interactive Swagger docs covering every endpoint.

## Quick start (frontend)

`Dashboard.jsx` is a single-file component meant to drop into any
Vite + React + Tailwind project (or paste directly into v0.dev / Cursor).
Minimal scaffold if starting fresh:

```bash
npm create vite@latest frontend -- --template react
cd frontend
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
# replace src/App.jsx content with Dashboard.jsx, import it from main.jsx
npm run dev
```

Make sure `tailwind.config.js` content globs include `./src/**/*.{js,jsx}`,
and that `index.css` has the three `@tailwind` directives. The dashboard
calls the backend at `http://localhost:8000` by default — edit `API_BASE`
at the top of `Dashboard.jsx` if your backend runs elsewhere.

## Switching to real Postgres

No code changes needed — just set an environment variable before starting
the backend:

```bash
export DATABASE_URL="postgresql://user:password@localhost:5432/returns_db"
uvicorn main:app --reload
```

`psycopg2-binary` (already in requirements.txt) handles the driver.

## API surface

| Method | Path                     | Purpose                                              |
|--------|--------------------------|-------------------------------------------------------|
| POST   | `/api/returns/submit`    | Runs the 4-agent pipeline on one return request       |
| GET    | `/api/returns`           | Lists processed/pending returns (dashboard history)   |
| GET    | `/api/orders`            | Lists mock orders (used to populate the submit form)  |
| GET    | `/api/notifications`     | Mock notification tray (Communication Agent output)   |
| GET    | `/api/analytics`         | Runs the Analytics Agent over aggregate data (LLM)     |
| GET    | `/api/analytics/raw`     | Instant, non-LLM KPI numbers (safe fallback for demos) |
| POST   | `/api/admin/reseed`      | Wipes and regenerates mock data                        |
| GET    | `/api/health`            | Health check                                            |

`/api/analytics/raw` is the one endpoint not explicitly in the original spec —
it's included as a zero-cost, zero-latency fallback so your live demo's KPI
cards render instantly even if you're offline or want to save API credits;
`/api/analytics` is the actual Analytics Agent endpoint the spec asked for.

## Safeguards in place

- Every agent: `max_iter=2`, `max_rpm=10` (hard-enforced, not advisory)
- Every task: `output_pydantic=<Schema>` — no manual JSON parsing, no regex,
  no "hope the LLM returns valid JSON." CrewAI handles structured extraction
  natively and FastAPI consumes the resulting `.model_dump()` dicts directly.
- `/api/returns/submit` and `/api/analytics` both catch agent-pipeline
  exceptions and return a clean `502` with a readable `detail` message
  instead of a raw stack trace — the most common cause during a demo is a
  missing or invalid `OPENAI_API_KEY`.

## Architecture notes

- **database.py** — SQLAlchemy models + `seed_data()`. Falls back to SQLite
  (`sqlite:///./returns_optimizer.db`) automatically; set `DATABASE_URL` for
  Postgres. Three customers are deterministically seeded as serial returners
  so the Fraud Agent has real patterns to catch on the very first demo run.
- **agents.py** — Builds the 5 agents (`Agent` objects), 5 task templates,
  and two public entry points: `run_returns_crew(...)` (sequential 4-agent
  pipeline: Classify → Fraud → Route → Communicate) and
  `run_analytics_crew(...)` (standalone Analytics Agent over aggregate data).
  Uses `langchain_openai.ChatOpenAI` configured for `gpt-4o`; CrewAI
  normalizes it internally into its own LLM wrapper, so model/temperature
  settings still apply correctly.
- **main.py** — FastAPI app. Persists every agent stage's structured output
  back onto the `ReturnRequest` row, logs a mock `NotificationLog` entry,
  and updates rolling customer fraud stats after each submission.
- **Dashboard.jsx** — Dark "ops control room" UI: a horizontal pipeline
  strip that visually steps through Classify → Fraud Check → Route → Notify
  while the request is in flight, a submit form pulling live mock orders,
  a history table, and a notification tray. Tailwind utility classes only,
  no external UI library required.
"# Auto_Ecommerce" 
