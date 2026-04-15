from __future__ import annotations

import numpy as np
import pandas as pd


def get_forecast_range(
    weather_row: dict[str, float],
    model,
    features: list[str],
) -> tuple[float, float, float]:
    def proba_for_row(row_dict: dict[str, float]) -> float:
        df_row = pd.DataFrame([{f: row_dict[f] for f in features}])
        proba = model.predict_proba(df_row)[:, 1]
        return float(proba[0])

    likely = proba_for_row(weather_row)

    optimistic = dict(weather_row)
    optimistic["HUMIDITY_MIN"] = optimistic["HUMIDITY_MIN"] + 15
    optimistic["HUMIDITY_MAX"] = optimistic["HUMIDITY_MAX"] + 15
    optimistic["WIND_MAX"] = optimistic["WIND_MAX"] * 0.7
    low = proba_for_row(optimistic)

    pessimistic = dict(weather_row)
    pessimistic["HUMIDITY_MIN"] = pessimistic["HUMIDITY_MIN"] - 15
    pessimistic["HUMIDITY_MAX"] = pessimistic["HUMIDITY_MAX"] - 15
    pessimistic["WIND_MAX"] = pessimistic["WIND_MAX"] * 1.3
    high = proba_for_row(pessimistic)

    low = float(np.clip(low, 0.0, 1.0))
    likely = float(np.clip(likely, 0.0, 1.0))
    high = float(np.clip(high, 0.0, 1.0))
    return (low, likely, high)


def get_daily_range(
    forecast_df: pd.DataFrame,
    model,
    features: list[str],
) -> list[dict]:
    results: list[dict] = []
    for date_val in sorted(forecast_df["DATE"].unique()):
        day_df = forecast_df[forecast_df["DATE"] == date_val]
        weather_row = {f: float(day_df[f].mean()) for f in features}
        low, likely, high = get_forecast_range(weather_row, model, features)
        results.append(
            {
                "date": pd.Timestamp(date_val).strftime("%Y-%m-%d"),
                "low": round(low, 4),
                "likely": round(likely, 4),
                "high": round(high, 4),
            }
        )
    return results
