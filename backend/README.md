# EmberLens API

Production-oriented **FastAPI** service that powers **EmberLens**, a wildfire risk intelligence capability for portfolio monitoring. The API combines a **7-day gridded forecast** (CSV + **XGBoost** model) with a **loan portfolio** dataset, exposes REST endpoints for dashboards and reporting, and optionally generates **natural-language executive briefings** via **Google Gemini**.

---

## Highlights

- **No database** — Forecast and loan data are loaded from CSV files at startup into memory; responses are derived from in-memory DataFrames.
- **Graceful degradation** — If the model or a CSV fails to load, the process still starts; routes that depend on missing resources return **HTTP 503** with a structured error body.
- **Scenario analysis** — `POST /api/scenario` perturbs wind and humidity, re-runs the classifier on the full grid, and returns comparative metrics plus a 7-day scenario forecast.
- **Briefing cache** — Successful Gemini responses are cached for **5 minutes** to limit API usage; failures fall back to a deterministic template without returning HTTP 500 from the briefing route.

---

## Architecture (conceptual)

```
┌─────────────────────────────────────────────────────────────┐
│  main.py (FastAPI, routes, Pydantic, startup loading)        │
└───────────────┬─────────────────────────────┬───────────────┘
                │                             │
        ┌───────▼───────┐             ┌───────▼───────┐
        │ services/     │             │ model/        │
        │ forecast.py   │             │ emberlens_    │
        │ anomaly.py    │             │ xgb_model.    │
        │ gemini.py     │             │ joblib        │
        └───────────────┘             └───────────────┘
                │
        ┌───────▼───────────────────────────────────────┐
        │ ../data/forecast_grid.csv                    │
        │ ../data/loan_portfolio.csv                 │
        └────────────────────────────────────────────┘
```

Service modules under `services/` contain **pure Python** (no FastAPI imports): they accept plain objects and return plain values or lists of dicts.

---

## Repository layout (this folder)

| Path | Description |
|------|-------------|
| `main.py` | Application entrypoint: `load_dotenv`, CORS, `FEATURES`, resource loading, `require_resources`, routes |
| `services/forecast.py` | `get_forecast_range`, `get_daily_range` (low/likely/high from model + weather row) |
| `services/anomaly.py` | `detect_anomalies` (daily risk spikes vs 7-day baseline) |
| `services/gemini.py` | `get_briefing` (Gemini prompt + response text extraction) |
| `model/emberlens_xgb_model.joblib` | Serialized XGBoost classifier (14 features) |
| `build_loan_portfolio.py` | Optional: build `loan_portfolio.csv` from a source CSV + forecast grid |
| `smoke_test_endpoints.py` | Optional: end-to-end HTTP checks (run against a live server) |
| `requirements.txt` | Pinned Python dependencies |
| `Procfile` | Process definition for platforms such as Railway |
| `.env.example` | Template for environment variables (copy to `.env`) |

---

## Data files (repository root)

CSV paths are resolved relative to the **repository root** (`EmberLens/data/`), not inside `backend/`:

| File | Purpose |
|------|---------|
| `../data/forecast_grid.csv` | ~1001 rows: 143 grid cells × 7 forecast days; weather, `RISK_SCORE`, etc. |
| `../data/loan_portfolio.csv` | Runtime loan file used by the API (grid-aligned columns + optional enrichment) |

At startup, if `loan_portfolio.csv` contains only **`LATITUDE`** / **`LONGITUDE`** (no `LAT_GRID`), the service **enriches** loans by snapping to the nearest forecast grid cell and deriving **`MAX_RISK_7D`** and **`EXPOSURE_TIER`**.

Optional workflow for a **rich** source file:

1. Maintain `../data/loan_portfolio_source.csv` (borrower fields + lat/lon).
2. Run `python build_loan_portfolio.py` from `backend/` to regenerate `../data/loan_portfolio.csv`.

---

## Environment variables

Copy `.env.example` to `.env` and set values locally. **Never commit `.env`.**

| Variable | Required | Description |
|----------|----------|-------------|
| `GEMINI_API_KEY` | For live briefings | Google AI Studio API key for Gemini |
| `GEMINI_MODEL` | No | Model ID (default: `gemini-2.5-flash`). Override if Google deprecates or restricts a model |

---

## Prerequisites

- **Python** 3.9+ (3.10+ recommended for long-term support)
- Dependencies from `requirements.txt` (see pinned versions)

---

## Installation

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
```

Ensure `../data/forecast_grid.csv` and `../data/loan_portfolio.csv` exist (or the corresponding paths will fail at startup and surface in `/health` and `503` responses).

---

## Running locally

From the **`backend`** directory (so `model/emberlens_xgb_model.joblib` resolves correctly):

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

- **Interactive docs:** `http://127.0.0.1:8000/docs`
- **OpenAPI JSON:** `http://127.0.0.1:8000/openapi.json`

---

## API overview

All business routes are under **`/api`**. Responses use JSON; floats are rounded to **four decimal places** where applicable; monetary fields are **integers** (USD).

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/health` | Liveness, row counts, `model_loaded`, `startup_errors` (always **200**) |
| `GET` | `/api/forecast` | Seven daily rows: mean risk from CSV, low/high from model bands, label |
| `GET` | `/api/map` | 143 cells: max 7-day risk per cell + loan count |
| `GET` | `/api/portfolio` | Exposure by tier/type, totals, top 10 loans by `MAX_RISK_7D` |
| `GET` | `/api/anomalies` | Days where mean risk exceeds 120% of the 7-day mean-of-means |
| `POST` | `/api/briefing` | Executive memo (Gemini or fallback); respects cache |
| `POST` | `/api/scenario` | JSON body: `wind_multiplier` (0.5–2), `humidity_delta` (−30 to +30); reruns model; invalidates briefing cache |

**Request body (`POST /api/scenario`):**

```json
{
  "wind_multiplier": 1.0,
  "humidity_delta": 0.0
}
```

**Failure mode:** If a required resource failed at startup, affected routes return **503** with:

```json
{
  "detail": {
    "error": "Service temporarily unavailable",
    "failed_resources": { "forecast_df": "..." }
  }
}
```

---

## Briefings (Gemini)

- The service calls Gemini with a structured prompt (peak day, zones, exposure, anomalies, weather drivers).
- On success, the memo is cached for **300 seconds** (`CACHE_TTL_SECONDS`).
- On failure (network, quota, model, empty response), the API returns a **fallback memo** and **does not** return HTTP 500 for that route.

---

## Smoke testing

With the server running:

```bash
python smoke_test_endpoints.py http://127.0.0.1:8000
```

This exercises all endpoints and validates response shapes and status codes (including **422** validation on invalid scenario input).

---

## Deployment

The API needs **three kinds of runtime assets** in addition to Python code:

1. **`backend/model/emberlens_xgb_model.joblib`** — XGBoost model (binary).
2. **`data/forecast_grid.csv`** — Forecast grid (relative to the **repository root**, sibling of `backend/`).
3. **`data/loan_portfolio.csv`** — Loan portfolio.

The **repository root** `.gitignore` ignores **`backend/**/*.joblib`** and **`backend/**/*.csv`**, so a plain `git push` often **does not** upload the model or CSVs. You must **ship those files by another means** (see below).

### How paths resolve (important)

| Asset | Default resolution |
|--------|-------------------|
| Model | `backend/model/emberlens_xgb_model.joblib` (next to `main.py`, **not** dependent on shell current working directory) |
| CSVs | `../data/` from `backend/` (i.e. **`EmberLens/data/`** in a full clone) |

Optional overrides (for Docker or platforms that only mount `backend/`):

| Environment variable | Purpose |
|----------------------|---------|
| `MODEL_PATH` | Absolute path to `emberlens_xgb_model.joblib` if not under `backend/model/` |
| `DATA_DIR` or `EMBERLENS_DATA_DIR` | Absolute path to the folder containing `forecast_grid.csv` and `loan_portfolio.csv` |

Example:

```bash
export MODEL_PATH=/var/emberlens/assets/emberlens_xgb_model.joblib
export DATA_DIR=/var/emberlens/assets/data
uvicorn main:app --host 0.0.0.0 --port 8000
```

### Option A — Deploy the full monorepo layout (simplest)

Ensure the running container or VM has:

```
your-app/
  backend/
    main.py
    model/
      emberlens_xgb_model.joblib    # copy in CI or artifact step
    Procfile
    requirements.txt
  data/
    forecast_grid.csv
    loan_portfolio.csv
```

- **Start command** (from `backend/`): `uvicorn main:app --host 0.0.0.0 --port $PORT`
- **Working directory** should be **`backend/`** so the `Procfile` matches local dev, or set `MODEL_PATH` / `DATA_DIR` if you start from another cwd.

**Railway / Render:** Set **Root Directory** to `backend` if the platform only builds that folder — then you **must** either attach a **volume** or build step that copies **`../data`** and **`model/*.joblib`** into predictable locations and set **`DATA_DIR`** and **`MODEL_PATH`**, *or* deploy from the **repo root** with a start command that `cd backend` and keeps `data/` at `../data` relative to `main.py` (parent of `backend` = repo root).

### Option B — Docker image (explicit COPY)

Copy artifacts into the image so paths are stable:

```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ /app/backend/
COPY data/ /app/data/
ENV DATA_DIR=/app/data
WORKDIR /app/backend
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

Adjust `COPY` lines to match your repo layout; set **`PORT`** from the platform if needed.

### Option C — Store artifacts outside Git

Typical for regulated data:

- Upload **`emberlens_xgb_model.joblib`** and CSVs to **S3-compatible storage** or an **internal artifact store**.
- In CI/CD or container **entrypoint**, download them to e.g. `/var/emberlens/data` and `/var/emberlens/model/emberlens_xgb_model.joblib`.
- Set **`DATA_DIR`** and **`MODEL_PATH`** to those paths.

### Platform environment variables

Set at minimum:

| Variable | Notes |
|----------|--------|
| `PORT` | Often injected by the host (Railway, Render, etc.); `Procfile` uses `$PORT` |
| `GEMINI_API_KEY` | Required for live briefings |
| `GEMINI_MODEL` | Optional; default `gemini-2.5-flash` |

### Procfile (Railway-style)

```
web: uvicorn main:app --host 0.0.0.0 --port $PORT
```

Ensure the **build** installs `requirements.txt` and the **release** includes the **joblib** and **CSV** files (or mounted paths).

### Verify after deploy

Open **`GET /health`**: `model_loaded` should be **`true`**, `forecast_rows` / `loan_rows` non-null, and `startup_errors` empty. If the model or CSVs are missing, those endpoints will show **`503`** with `failed_resources`.

---

## Troubleshooting

| Symptom | What to check |
|---------|----------------|
| `503` + `failed_resources` | `/health` for `startup_errors`; confirm CSV paths under `EmberLens/data/` and `model/emberlens_xgb_model.joblib` |
| Briefing always fallback | `GEMINI_API_KEY`, `GEMINI_MODEL`, and network; server logs show `[FALLBACK]` with reason |
| `KeyError` on loan columns | Raw-only CSV; ensure `LATITUDE`/`LONGITUDE` exist or use a built file with `LAT_GRID`/`LON_GRID` |
| Gemini `404` on model | Update `GEMINI_MODEL` to a current ID from [Google AI documentation](https://ai.google.dev/gemini-api/docs/models/gemini) |

---

## Security notes

- Treat **API keys** as secrets; use environment variables and secret managers in production.
- Do not commit **`.env`** or real keys into `.env.example`.
- Loan CSVs may contain **PII**; restrict access and comply with your organization’s data policy.

---

## License / attribution

This backend is part of the **EmberLens** project. Adjust licensing and ownership notices to match your repository’s root `LICENSE` or organizational policy.
