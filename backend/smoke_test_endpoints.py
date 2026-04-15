"""Smoke test all EmberLens API endpoints (stdlib only).

Usage:
  1) Start the server:  uvicorn main:app --host 127.0.0.1 --port 8000
  2) Run:                python smoke_test_endpoints.py [BASE_URL]

Example:
  python smoke_test_endpoints.py http://127.0.0.1:8000
"""
from __future__ import annotations

import json
import sys
import urllib.error
import urllib.request


def fail(msg: str) -> None:
    print(f"FAIL: {msg}")
    sys.exit(1)


def ok(msg: str) -> None:
    print(f"OK:   {msg}")


def http_get(base: str, path: str) -> tuple[int, object]:
    req = urllib.request.Request(base.rstrip("/") + path, method="GET")
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.status, json.loads(r.read().decode())


def http_post(base: str, path: str, body: dict | None = None) -> tuple[int, object]:
    data = None
    headers = {}
    if body is not None:
        data = json.dumps(body).encode()
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(
        base.rstrip("/") + path, data=data, headers=headers, method="POST"
    )
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.status, json.loads(r.read().decode())


def main() -> None:
    base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000"

    code, h = http_get(base, "/health")
    if code != 200:
        fail(f"/health status {code}")
    if h.get("status") != "ok":
        fail("/health status field")
    if not isinstance(h.get("startup_errors"), dict):
        fail("/health startup_errors")
    ok("/health 200 — status ok, startup_errors present")

    code, fc = http_get(base, "/api/forecast")
    if code != 200:
        fail(f"/api/forecast status {code}")
    if not isinstance(fc, list) or len(fc) != 7:
        fail(f"/api/forecast expected 7 items, got {len(fc) if isinstance(fc, list) else type(fc)}")
    d0 = fc[0]
    for key in ("date", "likely", "low", "high", "label", "avg_risk"):
        if key not in d0:
            fail(f"/api/forecast missing {key}")
    dates = [x["date"] for x in fc]
    if dates != sorted(dates):
        fail("/api/forecast dates not sorted")
    ok("/api/forecast 200 — 7 days, sorted dates, required fields present")

    code, mp = http_get(base, "/api/map")
    if code != 200:
        fail(f"/api/map status {code}")
    if not isinstance(mp, list) or len(mp) != 143:
        fail(f"/api/map expected 143 cells, got {len(mp)}")
    c0 = mp[0]
    for key in ("lat", "lon", "risk_score", "risk_label", "loan_count"):
        if key not in c0:
            fail(f"/api/map missing {key}")
    ok("/api/map 200 — 143 cells")

    code, pr = http_get(base, "/api/portfolio")
    if code != 200:
        fail(f"/api/portfolio status {code}")
    for key in (
        "total_at_risk_usd",
        "total_loans",
        "at_risk_loans",
        "by_tier",
        "by_type",
        "top_loans",
    ):
        if key not in pr:
            fail(f"/api/portfolio missing {key}")
    if len(pr["top_loans"]) != 10:
        fail("/api/portfolio top_loans should have 10 items")
    tl0 = pr["top_loans"][0]
    for key in ("loan_id", "lat", "lon", "value_usd", "property_type", "risk_score", "exposure_tier"):
        if key not in tl0:
            fail(f"/api/portfolio top_loans[0] missing {key}")
    ok("/api/portfolio 200 — aggregates + 10 top loans")

    code, an = http_get(base, "/api/anomalies")
    if code != 200:
        fail(f"/api/anomalies status {code}")
    if not isinstance(an, list):
        fail("/api/anomalies not a list")
    if an:
        a0 = an[0]
        for key in ("date", "score", "pct_above_avg", "alert_text"):
            if key not in a0:
                fail(f"/api/anomalies item missing {key}")
    ok(f"/api/anomalies 200 — {len(an)} item(s)")

    code, br1 = http_post(base, "/api/briefing")
    if code != 200:
        fail(f"/api/briefing status {code}")
    for key in ("memo", "cached", "generated_at"):
        if key not in br1:
            fail(f"/api/briefing missing {key}")
    if br1["cached"] is not False:
        fail("/api/briefing first call should be cached=false")
    ok("/api/briefing 200 — first response (cached=false)")

    code, br2 = http_post(base, "/api/briefing")
    if code != 200:
        fail(f"/api/briefing second status {code}")
    ok(f"/api/briefing second — cached={br2.get('cached')}")

    code, sc = http_post(
        base,
        "/api/scenario",
        {"wind_multiplier": 1.2, "humidity_delta": -10},
    )
    if code != 200:
        fail(f"/api/scenario status {code}")
    for key in ("scenario_label", "original_avg_risk", "scenario_avg_risk", "change_pct", "daily_forecast"):
        if key not in sc:
            fail(f"/api/scenario missing {key}")
    if len(sc["daily_forecast"]) != 7:
        fail("/api/scenario daily_forecast len")
    ok("/api/scenario 200 — 7-day daily_forecast")

    try:
        http_post(
            base,
            "/api/scenario",
            {"wind_multiplier": 5.0, "humidity_delta": 0},
        )
        fail("/api/scenario should reject wind_multiplier > 2 with 422")
    except urllib.error.HTTPError as e:
        if e.code != 422:
            fail(f"/api/scenario invalid body expected 422, got {e.code}")
    ok("/api/scenario 422 — invalid wind_multiplier rejected")

    code, br3 = http_post(base, "/api/briefing")
    if code != 200:
        fail("/api/briefing after scenario status {code}")
    if br3.get("cached") is False:
        ok("/api/briefing after scenario — cached=false (cache invalidated)")
    else:
        ok(f"/api/briefing after scenario — cached={br3.get('cached')!r}")

    print("\nAll endpoint checks passed.")


if __name__ == "__main__":
    try:
        main()
    except urllib.error.HTTPError as e:
        body = e.read().decode() if e.fp else ""
        fail(f"HTTP {e.code}: {body[:500]}")
