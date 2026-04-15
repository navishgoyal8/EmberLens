# EmberLens

**Live Website: [http://13.200.100.70/](http://13.200.100.70/)**

**Wildfire risk intelligence for portfolio monitoring** — a full-stack application that combines gridded meteorological and risk forecasts, an XGBoost classifier, loan exposure analytics, and optional AI-generated executive briefings. The system is delivered as a **FastAPI** service and a **React** dashboard.

---

## Table of contents

- [Overview](#overview)
- [Capabilities](#capabilities)
- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [Repository layout](#repository-layout)
- [Prerequisites](#prerequisites)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [API surface](#api-surface)
- [Production builds and deployment](#production-builds-and-deployment)
- [Testing and validation](#testing-and-validation)
- [Documentation](#documentation)

---

## Overview

EmberLens helps teams visualize **7-day fire-risk trajectories**, **geographic concentration** of exposure, **portfolio-level metrics**, **anomaly signals** against recent baselines, and **what-if scenarios** (wind and humidity perturbations). The backend loads forecast and loan data from CSV files at startup (no database), runs inference in memory, and can call **Google Gemini** for narrative briefings when configured.

The frontend consumes the same REST contract in development (via a Vite proxy) or in production (via a configurable API base URL).

---

## Capabilities

| Area | Description |
|------|-------------|
| **Forecast** | Daily low / likely / high risk bands and labels derived from the model and grid data |
| **Risk map** | Per-cell risk scores and loan counts over the LA-area grid |
| **Portfolio** | Tier and property-type rollups, totals, and top loans by risk |
| **Anomalies** | Days where aggregate risk meaningfully exceeds a short-term baseline |
| **Briefings** | Executive memo text (Gemini with caching and fallback, or template fallback on errors) |
| **Scenarios** | Re-run inference with scaled wind and adjusted humidity; compare aggregate and daily curves |

---

## Architecture

```mermaid
flowchart LR
  subgraph client [Web client]
    UI[React / Vite]
  end
  subgraph api [EmberLens API]
    FastAPI[FastAPI]
    Model[XGBoost joblib]
    CSV[(CSV data)]
    Gemini[Gemini API optional]
  end
  UI -->|HTTPS REST| FastAPI
  FastAPI --> Model
  FastAPI --> CSV
  FastAPI -.-> Gemini
```

- **Data plane:** `data/forecast_grid.csv` and `data/loan_portfolio.csv` (see [backend README](backend/README.md)) supply the grid and loans; paths resolve from the repository root by default.
- **Inference:** `backend/model/emberlens_xgb_model.joblib` is loaded at startup; missing assets are surfaced via `/health` and **503** on dependent routes.
- **Client:** The SPA calls `/health`, `/api/*`; in local dev, Vite proxies `/api` and `/health` to the API process.

---

## Technology stack

| Layer | Technologies |
|-------|----------------|
| **API** | Python 3.9+, FastAPI, Pydantic, pandas, scikit-learn / XGBoost (via joblib), Uvicorn |
| **Frontend** | React 19, React Router, Vite 6, Tailwind CSS, Axios, Recharts, Leaflet / react-leaflet |
| **Optional** | Google Gemini (Gemini API) for `/api/briefing` |

---

## Repository layout

```
EmberLens/
├── backend/                 # FastAPI application (see backend/README.md)
│   ├── main.py
│   ├── services/            # forecast, anomaly detection, Gemini helpers
│   ├── model/               # emberlens_xgb_model.joblib (not always in VCS)
│   └── requirements.txt
├── frontend/                # Vite + React SPA
│   ├── src/
│   ├── vite.config.js       # dev proxy to API :8000
│   └── package.json
├── data/                    # forecast_grid.csv, loan_portfolio.csv (often gitignored)
└── README.md                # this file
```

---

## Prerequisites

| Tool | Notes |
|------|--------|
| **Python** | 3.9 or newer (3.10+ recommended) |
| **Node.js** | 18.x or newer (for the frontend; use an LTS release when possible) |
| **Runtime assets** | Trained model file under `backend/model/`, CSVs under `data/` — see [backend README](backend/README.md) |

---

## Getting started

### 1. Clone and prepare the API

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
```

Ensure `data/forecast_grid.csv`, `data/loan_portfolio.csv`, and `backend/model/emberlens_xgb_model.joblib` are present (or set `DATA_DIR` / `MODEL_PATH` as documented in the backend README).

Start the API from the **`backend`** directory:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

- Interactive OpenAPI UI: **http://127.0.0.1:8000/docs**
- Health check: **http://127.0.0.1:8000/health**

### 2. Run the frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

The dev server (default **http://127.0.0.1:5173**) proxies **`/api`** and **`/health`** to **http://127.0.0.1:8000**, so the UI can use relative URLs without CORS friction during development.

### 3. Verify integration

- Open the app in the browser; the status indicator should reflect a **live** connection when `/health` returns **200**.
- Exercise forecast, map, portfolio, anomalies, scenario sliders, and briefing. Briefing requires `GEMINI_API_KEY` for live Gemini output; otherwise the API returns a deterministic fallback memo.

---

## Configuration

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env`. Typical variables:

| Variable | Purpose |
|----------|---------|
| `GEMINI_API_KEY` | Enables live Gemini briefings (optional) |
| `GEMINI_MODEL` | Model override (default set in code) |
| `DATA_DIR` / `EMBERLENS_DATA_DIR` | Absolute path to folder containing forecast and loan CSVs |
| `MODEL_PATH` | Absolute path to `emberlens_xgb_model.joblib` if not under `backend/model/` |

Never commit secrets. See **Environment variables** and **Deployment** in [backend/README.md](backend/README.md).

### Frontend

| Variable | Purpose |
|----------|---------|
| `VITE_API_URL` | **Production:** full origin of the API (no trailing slash), e.g. `https://api.example.com`. **Development:** leave unset so requests stay relative and use the Vite proxy. |

Copy `frontend/.env.example` to `frontend/.env.local` (or `.env`) when you need to override the API origin locally or for a production build.

---

## API surface

All business routes are under **`/api`**. Summary:

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/health` | Liveness, row counts, model load status, startup errors |
| `GET` | `/api/forecast` | Seven-day forecast series |
| `GET` | `/api/map` | Grid cells with risk and loan counts |
| `GET` | `/api/portfolio` | Portfolio aggregates and top loans |
| `GET` | `/api/anomalies` | Risk spike days vs baseline |
| `POST` | `/api/briefing` | Executive memo (body optional) |
| `POST` | `/api/scenario` | JSON: `wind_multiplier`, `humidity_delta` |

Request and response schemas, error behavior (**503** when resources are missing), and validation rules are documented in **[backend/README.md](backend/README.md)**.

---

## Production builds and deployment

### Frontend

```bash
cd frontend
npm ci
npm run build
```

Set **`VITE_API_URL`** to your public API origin before `npm run build` when the static assets are served from a different host than the API. Serve the contents of `frontend/dist/` with any static host or CDN.

### Backend

Run Uvicorn (or your platform’s process manager) with the same working directory and asset paths as in development, or override paths via **`MODEL_PATH`** and **`DATA_DIR`**. See **Deployment** in [backend/README.md](backend/README.md) for Railway-style layouts, Docker considerations, and shipping **`.joblib`** and **CSV** artifacts outside Git.

---

## Testing and validation

- **Backend:** With the server running, from `backend/`:

  ```bash
  python smoke_test_endpoints.py http://127.0.0.1:8000
  ```

  This exercises endpoints and validates response shapes (including invalid scenario payloads).

- **Frontend:** `npm run build` catches bundling and type issues; use `npm run preview` to smoke-test the production bundle locally.

---

## Documentation

| Document | Contents |
|----------|----------|
| [backend/README.md](backend/README.md) | API details, data files, env vars, deployment, smoke tests, troubleshooting |
| `frontend/.env.example` | Frontend environment template |

For OpenAPI schema and interactive requests, open **`/docs`** on a running API instance.

---

## License and support

This repository is maintained as part of the EmberLens project. Add a license file and support contacts here if your organization requires them.
