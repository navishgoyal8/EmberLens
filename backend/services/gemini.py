import os

import google.generativeai as genai

# Unversioned names like gemini-1.5-flash often 404 on current API; use a stable ID.
# Override with GEMINI_MODEL in .env if Google rotates defaults.
_DEFAULT_MODEL = "gemini-2.5-flash"


def _response_text(response) -> str:
    text = getattr(response, "text", None)
    if text:
        return text
    candidates = getattr(response, "candidates", None) or []
    if candidates:
        parts = getattr(candidates[0].content, "parts", None) or []
        out = "".join(getattr(p, "text", "") for p in parts)
        if out:
            return out
    raise ValueError("Gemini returned no text (empty or blocked response)")


def get_briefing(
    peak_day: str,
    peak_score: float,
    top_zones: list[dict],
    total_exposure_millions: float,
    at_risk_loan_count: int,
    anomalies: list[dict],
) -> str:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key or not str(api_key).strip():
        raise ValueError("GEMINI_API_KEY is not set")
    genai.configure(api_key=api_key)
    model_name = os.getenv("GEMINI_MODEL", _DEFAULT_MODEL).strip() or _DEFAULT_MODEL
    model = genai.GenerativeModel(model_name)

    zones_lines = []
    for z in top_zones:
        lat = z["lat"]
        lon = z["lon"]
        mr = round(float(z["max_risk"]), 2)
        zones_lines.append(f"Lat {lat}, Lon {lon} — Max risk {mr}")
    zones_str = "\n".join(zones_lines) if zones_lines else ""

    if not anomalies:
        anomalies_str = "None detected"
    else:
        anomaly_lines = []
        for a in anomalies:
            anomaly_lines.append(
                f"{a['date']}: risk score {a['score']}, {a['pct_above_avg']}% above average"
            )
        anomalies_str = "\n".join(anomaly_lines)

    prompt = f"""You are EmberLens, an AI wildfire risk analyst for NatWest Bank writing for senior loan officers who are not data scientists.

Forecast data for the period April 11-17, 2026:
- Peak risk day: {peak_day} with mean risk score {peak_score}
- Top three zones by maximum risk:
{zones_str}
- Total at-risk exposure: {total_exposure_millions} million USD across {at_risk_loan_count} loans in moderate and high exposure tiers
- Anomalies:
{anomalies_str}
- Key weather drivers: wind speeds up to 25.5 km/h and minimum humidity dropping to 31%

Writing instructions: Produce exactly three paragraphs with no headers, no bullet points, and no markdown formatting. Paragraph one must cover risk assessment — what the risk level is, when it peaks, and why based on the weather drivers. Paragraph two must cover portfolio exposure with specific dollar figures, which property types face highest risk, and which zones are most exposed. Paragraph three must give exactly three specific actionable recommendations for NatWest loan officers referencing loan counts and dollar values.

Tone: Use professional banking language. Be confident but not alarmist. Write for a non-technical reader."""

    response = model.generate_content(prompt)
    return _response_text(response)
