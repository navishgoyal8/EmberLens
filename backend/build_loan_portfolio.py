"""
Build data/loan_portfolio.csv from the editable source loan file.

Reads data/loan_portfolio_source.csv (borrower details, LATITUDE/LONGITUDE),
snaps each loan to the nearest 10km grid cell in data/forecast_grid.csv,
sets MAX_RISK_7D and EXPOSURE_TIER, and writes data/loan_portfolio.csv for the API.

If data/loan_portfolio_source.csv is missing, falls back to repo-root loan_portfolio.csv.

Run from the backend directory: python build_loan_portfolio.py
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

BACKEND_DIR = Path(__file__).resolve().parent
ROOT = BACKEND_DIR.parent
DATA = ROOT / "data"
SOURCE_PRIMARY = DATA / "loan_portfolio_source.csv"
SOURCE_LEGACY = ROOT / "loan_portfolio.csv"
FORECAST = DATA / "forecast_grid.csv"
OUT = DATA / "loan_portfolio.csv"


def exposure_tier_from_risk(max_risk: float) -> str:
    if max_risk < 0.20:
        return "Very Low"
    if max_risk < 0.40:
        return "Low"
    if max_risk < 0.60:
        return "Moderate"
    return "High"


def resolve_source_path() -> Path:
    if SOURCE_PRIMARY.is_file():
        return SOURCE_PRIMARY
    if SOURCE_LEGACY.is_file():
        return SOURCE_LEGACY
    raise SystemExit(
        f"Missing loan source: add {SOURCE_PRIMARY} "
        f"(or legacy {SOURCE_LEGACY})"
    )


def main() -> None:
    src = resolve_source_path()
    if not FORECAST.is_file():
        raise SystemExit(f"Missing forecast grid: {FORECAST}")

    raw = pd.read_csv(src)
    fc = pd.read_csv(FORECAST)
    fc["DATE"] = pd.to_datetime(fc["DATE"])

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

    lat_col = raw["LATITUDE"].astype(float).values
    lon_col = raw["LONGITUDE"].astype(float).values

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

    out = pd.DataFrame(
        {
            "LOAN_ID": raw["LOAN_ID"].astype(str),
            "LAT_GRID": snapped_lat,
            "LON_GRID": snapped_lon,
            "LOAN_VALUE_USD": raw["LOAN_VALUE_USD"].apply(lambda x: int(round(float(x)))),
            "PROPERTY_TYPE": raw["PROPERTY_TYPE"].astype(str),
            "MAX_RISK_7D": max_risks,
            "EXPOSURE_TIER": [exposure_tier_from_risk(r) for r in max_risks],
            "LATITUDE": lat_col,
            "LONGITUDE": lon_col,
            "BORROWER_NAME": raw["BORROWER_NAME"].astype(str),
            "ADDRESS": raw["ADDRESS"].astype(str),
            "EMAIL": raw["EMAIL"].astype(str),
            "CREDIT_SCORE": raw["CREDIT_SCORE"].astype(int),
            "INTEREST_RATE": raw["INTEREST_RATE"].astype(float),
            "DURATION_YRS": raw["DURATION_YRS"].astype(int),
            "STATUS": raw["STATUS"].astype(str),
        }
    )

    OUT.parent.mkdir(parents=True, exist_ok=True)
    out.to_csv(OUT, index=False)
    print(f"[build_loan_portfolio] Read {src}")
    print(f"[build_loan_portfolio] Wrote {len(out)} rows to {OUT}")


if __name__ == "__main__":
    main()
