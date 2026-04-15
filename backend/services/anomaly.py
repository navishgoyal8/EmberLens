from __future__ import annotations

import pandas as pd


def detect_anomalies(forecast_df: pd.DataFrame) -> list[dict]:
    daily_means = forecast_df.groupby("DATE", sort=True)["RISK_SCORE"].mean()
    baseline = daily_means.mean()

    anomalies: list[dict] = []
    for date_val, daily_mean in daily_means.items():
        if daily_mean <= baseline * 1.20:
            continue
        ts = pd.Timestamp(date_val)
        month_day = f"{ts.strftime('%B')} {ts.day}"
        score = round(float(daily_mean), 4)
        pct_above_avg = round(
            float((daily_mean - baseline) / baseline * 100) if baseline != 0 else 0.0,
            2,
        )
        pct_int = round(pct_above_avg)
        alert_text = (
            f"Risk spike detected on {month_day} — {pct_int}% above 7-day average"
        )
        anomalies.append(
            {
                "date": month_day,
                "score": score,
                "pct_above_avg": pct_above_avg,
                "alert_text": alert_text,
            }
        )

    anomalies.sort(key=lambda x: x["score"], reverse=True)
    return anomalies
