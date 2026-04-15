from __future__ import annotations

import os
import time
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field

from services.anomaly import detect_anomalies
from services.forecast import get_forecast_range
from services.gemini import get_briefing

load_dotenv()

app = FastAPI(
    title="EmberLens API",
    description="Wildfire risk intelligence backend for NatWest Bank",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ScenarioRequest(BaseModel):
    wind_multiplier: float = Field(default=1.0, ge=0.5, le=2.0)
    humidity_delta: float = Field(default=0.0, ge=-30.0, le=30.0)


class HealthResponse(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    status: str
    forecast_rows: int | None
    loan_rows: int | None
    model_loaded: bool
    startup_errors: dict[str, str]


class ForecastDayResponse(BaseModel):
    date: str
    likely: float
    low: float
    high: float
    label: str
    avg_risk: float


class MapCellResponse(BaseModel):
    lat: float
    lon: float
    risk_score: float
    risk_label: str
    loan_count: int


class PortfolioByTier(BaseModel):
    tier: str
    loan_count: int
    exposure_usd: int


class PortfolioByType(BaseModel):
    property_type: str
    loan_count: int
    exposure_usd: int


class TopLoanResponse(BaseModel):
    loan_id: str
    lat: float
    lon: float
    value_usd: int
    property_type: str
    risk_score: float
    exposure_tier: str
    latitude: float | None = None
    longitude: float | None = None
    borrower_name: str | None = None
    address: str | None = None
    email: str | None = None
    credit_score: int | None = None
    interest_rate: float | None = None
    duration_yrs: int | None = None
    status: str | None = None


class PortfolioResponse(BaseModel):
    total_at_risk_usd: int
    total_loans: int
    at_risk_loans: int
    by_tier: list[PortfolioByTier]
    by_type: list[PortfolioByType]
    top_loans: list[TopLoanResponse]


class AnomalyResponse(BaseModel):
    date: str
    score: float
    pct_above_avg: float
    alert_text: str


class BriefingResponse(BaseModel):
    memo: str
    cached: bool
    generated_at: str | None


class ScenarioDailyItem(BaseModel):
    date: str
    likely: float
    low: float
    high: float
    label: str
    avg_risk: float


class ScenarioResponse(BaseModel):
    scenario_label: str
    original_avg_risk: float
    scenario_avg_risk: float
    change_pct: float
    daily_forecast: list[ScenarioDailyItem]


FEATURES = [
    "MONTH",
    "DAY_OF_YEAR",
    "LAT_GRID",
    "LON_GRID",
    "HIST_FIRE_COUNT",
    "TEMP_MAX",
    "TEMP_MIN",
    "WIND_MAX",
    "HUMIDITY_MAX",
    "HUMIDITY_MIN",
    "PRECIP",
    "PRECIP_7D",
    "PRECIP_30D",
    "EVAPOTRANSPIRATION",
]

model = None
forecast_df = None
loan_df = None

cached_briefing: str | None = None
cache_timestamp: float | None = None

CACHE_TTL_SECONDS = 300

startup_errors: dict[str, str] = {}

_BACKEND_DIR = Path(__file__).resolve().parent
_REPO_ROOT = _BACKEND_DIR.parent


def _resolve_data_dir() -> Path:
    """CSV directory: DATA_DIR or repo-root data/ (sibling of backend/)."""
    raw = os.getenv("DATA_DIR") or os.getenv("EMBERLENS_DATA_DIR")
    if raw:
        return Path(raw).expanduser().resolve()
    return _REPO_ROOT / "data"


def _resolve_model_path() -> Path:
    """Joblib model: MODEL_PATH or backend/model/emberlens_xgb_model.joblib next to this file."""
    raw = os.getenv("MODEL_PATH")
    if raw:
        return Path(raw).expanduser().resolve()
    return _BACKEND_DIR / "model" / "emberlens_xgb_model.joblib"


_DATA_DIR = _resolve_data_dir()
_MODEL_PATH = _resolve_model_path()

try:
    model = joblib.load(_MODEL_PATH)
    print(f"[STARTUP] Loaded XGBoost model from {_MODEL_PATH}")
except Exception as e:
    startup_errors["model"] = str(e)
    print(f"[STARTUP ERROR] model: {e}")

try:
    forecast_df = pd.read_csv(_DATA_DIR / "forecast_grid.csv")
    forecast_df["DATE"] = pd.to_datetime(forecast_df["DATE"])
    print("[STARTUP] Loaded forecast_grid.csv")
except Exception as e:
    startup_errors["forecast_df"] = str(e)
    print(f"[STARTUP ERROR] forecast_df: {e}")

try:
    loan_df = pd.read_csv(_DATA_DIR / "loan_portfolio.csv")
    print("[STARTUP] Loaded loan_portfolio.csv")
except Exception as e:
    startup_errors["loan_df"] = str(e)
    print(f"[STARTUP ERROR] loan_df: {e}")


def _tier_from_max_risk(max_risk: float) -> str:
    if max_risk < 0.20:
        return "Very Low"
    if max_risk < 0.40:
        return "Low"
    if max_risk < 0.60:
        return "Moderate"
    return "High"


def _enrich_loans_with_forecast(loans: pd.DataFrame, fc: pd.DataFrame) -> pd.DataFrame:
    """Ensure grid columns exist: either use pre-built columns or derive from LAT/LON."""
    if "LAT_GRID" in loans.columns and "LON_GRID" in loans.columns:
        if "MAX_RISK_7D" in loans.columns and "EXPOSURE_TIER" in loans.columns:
            return loans
        out = loans.copy()
        for col in ("MAX_RISK_7D", "EXPOSURE_TIER"):
            if col in out.columns:
                out = out.drop(columns=[col])
        cell_max = (
            fc.groupby(["LAT_GRID", "LON_GRID"], as_index=False)["RISK_SCORE"]
            .max()
            .rename(columns={"RISK_SCORE": "MAX_RISK_7D"})
        )
        out = out.merge(cell_max, on=["LAT_GRID", "LON_GRID"], how="left")
        out["EXPOSURE_TIER"] = out["MAX_RISK_7D"].map(
            lambda r: _tier_from_max_risk(float(r))
        )
        return out

    if "LATITUDE" not in loans.columns or "LONGITUDE" not in loans.columns:
        raise ValueError(
            "loan_portfolio.csv must include (LAT_GRID, LON_GRID) or (LATITUDE, LONGITUDE)"
        )

    grid = fc[["LAT_GRID", "LON_GRID"]].drop_duplicates().values.astype(np.float64)
    cell_max = (
        fc.groupby(["LAT_GRID", "LON_GRID"], as_index=False)["RISK_SCORE"]
        .max()
        .rename(columns={"RISK_SCORE": "MAX_RISK_7D"})
    )
    cell_lookup = {
        (float(r["LAT_GRID"]), float(r["LON_GRID"])): float(r["MAX_RISK_7D"])
        for _, r in cell_max.iterrows()
    }

    lat_col = loans["LATITUDE"].astype(float).values
    lon_col = loans["LONGITUDE"].astype(float).values
    snapped_lat: list[float] = []
    snapped_lon: list[float] = []
    max_risks: list[float] = []

    for lat, lon in zip(lat_col, lon_col):
        d = (grid[:, 0] - lat) ** 2 + (grid[:, 1] - lon) ** 2
        j = int(np.argmin(d))
        gl, gn = float(grid[j, 0]), float(grid[j, 1])
        snapped_lat.append(gl)
        snapped_lon.append(gn)
        max_risks.append(cell_lookup[(gl, gn)])

    out = loans.copy()
    out["LAT_GRID"] = snapped_lat
    out["LON_GRID"] = snapped_lon
    out["MAX_RISK_7D"] = max_risks
    out["EXPOSURE_TIER"] = [_tier_from_max_risk(r) for r in max_risks]
    return out


if forecast_df is not None and loan_df is not None:
    try:
        loan_df = _enrich_loans_with_forecast(loan_df, forecast_df)
        print("[STARTUP] Loan portfolio aligned to forecast grid")
    except Exception as e:
        startup_errors["loan_df"] = str(e)
        loan_df = None
        print(f"[STARTUP ERROR] loan_df: {e}")


def require_resources(*args: str) -> None:
    failed = {name: startup_errors[name] for name in args if name in startup_errors}
    if failed:
        raise HTTPException(
            status_code=503,
            detail={
                "error": "Service temporarily unavailable",
                "failed_resources": failed,
            },
        )


def risk_score_to_label(score: float) -> str:
    if score < 0.20:
        return "Very Low"
    if score < 0.40:
        return "Low"
    if score < 0.60:
        return "Moderate"
    if score < 0.80:
        return "High"
    return "Very High"


def round4(x: float) -> float:
    return round(float(x), 4)


BRIEFING_FALLBACK = """EmberLens forecasts moderate wildfire risk across LA County for the current 7-day period, with conditions most elevated around {peak_day} driven by sustained wind activity and low relative humidity across the inland corridors. While risk levels remain within moderate bounds, the pattern of dry conditions warrants proactive portfolio monitoring rather than reactive response.

NatWest's LA County loan portfolio shows {exposure_millions} million dollars in exposure across {at_risk_loans} loans situated in moderate-risk zones, with the majority concentrated in residential properties across the inland valley grid cells. Commercial properties in the higher-elevation zones represent a smaller but more concentrated risk given their collateral values and relative proximity to historically active fire corridors.

Recommended actions for loan officers: First, flag all residential loans exceeding one million dollars in grid cells with a 7-day maximum risk score above 0.45 for expedited collateral review before the peak risk window. Second, contact insurance partners to verify active coverage for the top 50 loans by value in moderate and high exposure tiers. Third, apply a temporary hold on new loan originations in grid cells scoring above 0.50 until the current forecast period clears and the next 7-day assessment is available."""


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        forecast_rows=len(forecast_df) if forecast_df is not None else None,
        loan_rows=len(loan_df) if loan_df is not None else None,
        model_loaded=model is not None,
        startup_errors=dict(startup_errors),
    )


@app.get("/api/forecast", response_model=list[ForecastDayResponse])
def api_forecast() -> list[ForecastDayResponse]:
    require_resources("model", "forecast_df")
    assert model is not None and forecast_df is not None

    out: list[ForecastDayResponse] = []
    for date_val in sorted(forecast_df["DATE"].unique()):
        day_rows = forecast_df[forecast_df["DATE"] == date_val]
        likely = float(day_rows["RISK_SCORE"].mean())
        weather_row = {f: float(day_rows[f].mean()) for f in FEATURES}
        low, _mid, high = get_forecast_range(weather_row, model, FEATURES)
        label = risk_score_to_label(likely)
        date_iso = pd.Timestamp(date_val).strftime("%Y-%m-%d")
        out.append(
            ForecastDayResponse(
                date=date_iso,
                likely=round4(likely),
                low=round4(low),
                high=round4(high),
                label=label,
                avg_risk=round4(likely),
            )
        )
    return out


@app.get("/api/map", response_model=list[MapCellResponse])
def api_map() -> list[MapCellResponse]:
    require_resources("forecast_df", "loan_df")
    assert forecast_df is not None and loan_df is not None

    cell_max = (
        forecast_df.groupby(["LAT_GRID", "LON_GRID"], as_index=False)["RISK_SCORE"]
        .max()
        .rename(columns={"RISK_SCORE": "risk_score"})
    )

    loan_counts = (
        loan_df.groupby(["LAT_GRID", "LON_GRID"])
        .size()
        .reset_index(name="loan_count")
    )

    merged = cell_max.merge(
        loan_counts,
        on=["LAT_GRID", "LON_GRID"],
        how="left",
    )
    merged["loan_count"] = merged["loan_count"].fillna(0).astype(int)

    result: list[MapCellResponse] = []
    for _, row in merged.iterrows():
        rs = float(row["risk_score"])
        result.append(
            MapCellResponse(
                lat=round4(float(row["LAT_GRID"])),
                lon=round4(float(row["LON_GRID"])),
                risk_score=round4(rs),
                risk_label=risk_score_to_label(rs),
                loan_count=int(row["loan_count"]),
            )
        )
    return result


@app.get(
    "/api/portfolio",
    response_model=PortfolioResponse,
    response_model_exclude_none=True,
)
def api_portfolio() -> PortfolioResponse:
    require_resources("loan_df")
    assert loan_df is not None

    df = loan_df.copy()

    by_tier_rows: list[PortfolioByTier] = []
    for tier, g in df.groupby("EXPOSURE_TIER"):
        by_tier_rows.append(
            PortfolioByTier(
                tier=str(tier),
                loan_count=int(len(g)),
                exposure_usd=int(g["LOAN_VALUE_USD"].sum()),
            )
        )

    by_type_rows: list[PortfolioByType] = []
    for ptype, g in df.groupby("PROPERTY_TYPE"):
        by_type_rows.append(
            PortfolioByType(
                property_type=str(ptype),
                loan_count=int(len(g)),
                exposure_usd=int(g["LOAN_VALUE_USD"].sum()),
            )
        )

    at_risk = df[df["EXPOSURE_TIER"].isin(["Moderate", "High"])]
    total_at_risk_usd = int(at_risk["LOAN_VALUE_USD"].sum())
    at_risk_loans = int(len(at_risk))

    top = df.sort_values("MAX_RISK_7D", ascending=False).head(10)
    top_loans: list[TopLoanResponse] = []
    for _, row in top.iterrows():
        extra: dict = {}
        if "LATITUDE" in df.columns and pd.notna(row.get("LATITUDE")):
            extra["latitude"] = round4(float(row["LATITUDE"]))
        if "LONGITUDE" in df.columns and pd.notna(row.get("LONGITUDE")):
            extra["longitude"] = round4(float(row["LONGITUDE"]))
        if "BORROWER_NAME" in df.columns and pd.notna(row.get("BORROWER_NAME")):
            extra["borrower_name"] = str(row["BORROWER_NAME"])
        if "ADDRESS" in df.columns and pd.notna(row.get("ADDRESS")):
            extra["address"] = str(row["ADDRESS"])
        if "EMAIL" in df.columns and pd.notna(row.get("EMAIL")):
            extra["email"] = str(row["EMAIL"])
        if "CREDIT_SCORE" in df.columns and pd.notna(row.get("CREDIT_SCORE")):
            extra["credit_score"] = int(row["CREDIT_SCORE"])
        if "INTEREST_RATE" in df.columns and pd.notna(row.get("INTEREST_RATE")):
            extra["interest_rate"] = round4(float(row["INTEREST_RATE"]))
        if "DURATION_YRS" in df.columns and pd.notna(row.get("DURATION_YRS")):
            extra["duration_yrs"] = int(row["DURATION_YRS"])
        if "STATUS" in df.columns and pd.notna(row.get("STATUS")):
            extra["status"] = str(row["STATUS"])
        top_loans.append(
            TopLoanResponse(
                loan_id=str(row["LOAN_ID"]),
                lat=round4(float(row["LAT_GRID"])),
                lon=round4(float(row["LON_GRID"])),
                value_usd=int(row["LOAN_VALUE_USD"]),
                property_type=str(row["PROPERTY_TYPE"]),
                risk_score=round4(float(row["MAX_RISK_7D"])),
                exposure_tier=str(row["EXPOSURE_TIER"]),
                **extra,
            )
        )

    return PortfolioResponse(
        total_at_risk_usd=total_at_risk_usd,
        total_loans=int(len(df)),
        at_risk_loans=at_risk_loans,
        by_tier=by_tier_rows,
        by_type=by_type_rows,
        top_loans=top_loans,
    )


@app.get("/api/anomalies", response_model=list[AnomalyResponse])
def api_anomalies() -> list[AnomalyResponse]:
    require_resources("forecast_df")
    assert forecast_df is not None

    raw = detect_anomalies(forecast_df)
    return [
        AnomalyResponse(
            date=r["date"],
            score=round4(float(r["score"])),
            pct_above_avg=round(float(r["pct_above_avg"]), 2),
            alert_text=r["alert_text"],
        )
        for r in raw
    ]


@app.post("/api/briefing", response_model=BriefingResponse)
def api_briefing() -> BriefingResponse:
    require_resources("model", "forecast_df", "loan_df")
    assert model is not None and forecast_df is not None and loan_df is not None

    global cached_briefing, cache_timestamp

    now = time.time()
    if (
        cached_briefing is not None
        and cache_timestamp is not None
        and (now - cache_timestamp) < CACHE_TTL_SECONDS
    ):
        print("[CACHE] Serving cached briefing")
        gen_iso = datetime.fromtimestamp(cache_timestamp, tz=timezone.utc).isoformat()
        return BriefingResponse(
            memo=cached_briefing,
            cached=True,
            generated_at=gen_iso,
        )

    daily_means = forecast_df.groupby("DATE")["RISK_SCORE"].mean()
    peak_date = daily_means.idxmax()
    peak_ts = pd.Timestamp(peak_date)
    peak_day = f"{peak_ts.strftime('%B')} {peak_ts.day}"
    peak_score = round4(float(daily_means.max()))

    cell_max = forecast_df.groupby(["LAT_GRID", "LON_GRID"])["RISK_SCORE"].max()
    top_zones = []
    for (lat, lon), max_risk in cell_max.nlargest(3).items():
        top_zones.append(
            {
                "lat": float(lat),
                "lon": float(lon),
                "max_risk": float(max_risk),
            }
        )

    exp_df = loan_df[loan_df["EXPOSURE_TIER"].isin(["Moderate", "High"])]
    total_exposure_millions = round(float(exp_df["LOAN_VALUE_USD"].sum()) / 1_000_000, 1)

    anomalies = detect_anomalies(forecast_df)

    print("[GEMINI] Calling Gemini API")
    try:
        memo = get_briefing(
            peak_day=peak_day,
            peak_score=peak_score,
            top_zones=top_zones,
            total_exposure_millions=total_exposure_millions,
            at_risk_loan_count=int(len(exp_df)),
            anomalies=anomalies,
        )
        cached_briefing = memo
        cache_timestamp = time.time()
        print("[GEMINI] Response received")
        gen_at = datetime.now(timezone.utc).isoformat()
        return BriefingResponse(memo=memo, cached=False, generated_at=gen_at)
    except Exception as e:
        print(f"[FALLBACK] Gemini call failed, returning fallback memo: {e}")
        memo = BRIEFING_FALLBACK.format(
            peak_day=peak_day,
            exposure_millions=total_exposure_millions,
            at_risk_loans=int(len(exp_df)),
        )
        return BriefingResponse(memo=memo, cached=False, generated_at=None)


@app.post("/api/scenario", response_model=ScenarioResponse)
def api_scenario(body: ScenarioRequest) -> ScenarioResponse:
    require_resources("model", "forecast_df")
    assert model is not None and forecast_df is not None

    global cached_briefing, cache_timestamp

    print(
        f"[SCENARIO] Rerunning model on 1001 rows wind_multiplier={body.wind_multiplier} "
        f"humidity_delta={body.humidity_delta}"
    )

    modified = forecast_df.copy()
    modified["WIND_MAX"] = modified["WIND_MAX"] * body.wind_multiplier
    modified["HUMIDITY_MIN"] = (modified["HUMIDITY_MIN"] + body.humidity_delta).clip(
        0, 100
    )
    modified["HUMIDITY_MAX"] = (modified["HUMIDITY_MAX"] + body.humidity_delta).clip(
        0, 100
    )

    proba = model.predict_proba(modified[FEATURES])[:, 1]
    modified["RISK_SCORE_SCENARIO"] = proba

    original_avg_risk = float(forecast_df["RISK_SCORE"].mean())
    scenario_avg_risk = float(modified["RISK_SCORE_SCENARIO"].mean())
    if original_avg_risk != 0:
        change_pct = round(
            (scenario_avg_risk - original_avg_risk) / original_avg_risk * 100,
            2,
        )
    else:
        change_pct = 0.0

    daily_forecast: list[ScenarioDailyItem] = []
    for date_val in sorted(modified["DATE"].unique()):
        day_rows = modified[modified["DATE"] == date_val]
        likely = float(day_rows["RISK_SCORE_SCENARIO"].mean())
        weather_row = {f: float(day_rows[f].mean()) for f in FEATURES}
        low, _mid, high = get_forecast_range(weather_row, model, FEATURES)
        label = risk_score_to_label(likely)
        date_iso = pd.Timestamp(date_val).strftime("%Y-%m-%d")
        daily_forecast.append(
            ScenarioDailyItem(
                date=date_iso,
                likely=round4(likely),
                low=round4(low),
                high=round4(high),
                label=label,
                avg_risk=round4(likely),
            )
        )

    parts: list[str] = []
    if body.wind_multiplier > 1.0:
        parts.append(f"Wind +{round((body.wind_multiplier - 1) * 100)}%")
    elif body.wind_multiplier < 1.0:
        parts.append(f"Wind -{round((1 - body.wind_multiplier) * 100)}%")
    if body.humidity_delta > 0:
        parts.append(f"Humidity +{round(body.humidity_delta)}")
    elif body.humidity_delta < 0:
        parts.append(f"Humidity -{round(abs(body.humidity_delta))}")
    scenario_label = ", ".join(parts)

    cached_briefing = None
    cache_timestamp = None

    return ScenarioResponse(
        scenario_label=scenario_label,
        original_avg_risk=round4(original_avg_risk),
        scenario_avg_risk=round4(scenario_avg_risk),
        change_pct=change_pct,
        daily_forecast=daily_forecast,
    )
