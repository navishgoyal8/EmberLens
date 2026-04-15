import axios from 'axios'

/**
 * Base URL for the FastAPI backend.
 * - Development (Vite): leave unset to use relative `/api` (see vite.config.js proxy → :8000).
 * - Production: set VITE_API_URL=https://your-api-host.example.com
 */
const baseURL = import.meta.env.VITE_API_URL ?? ''

const API = axios.create({
  baseURL,
  timeout: 120000,
  headers: { 'Content-Type': 'application/json' },
})

API.interceptors.response.use(
  response => response,
  error => {
    console.warn('API call failed:', error.message)
    return Promise.reject(error)
  }
)

// ── Normalizers (backend ↔ UI shapes) ─────────────────────────────────────────

/** Map API forecast row → chart row (+ baseline, isPeak). */
export function normalizeForecastPoint(row, index, allRows) {
  const likely = Number(row.likely ?? row.avg_risk ?? 0)
  const all = allRows || []
  const peakIdx = all.reduce(
    (best, r, j) =>
      Number(r.likely ?? r.avg_risk ?? 0) > Number(all[best]?.likely ?? all[best]?.avg_risk ?? 0)
        ? j
        : best,
    0
  )
  const avgBaseline =
    all.length > 0
      ? all.reduce((s, r) => s + Number(r.avg_risk ?? r.likely ?? 0), 0) / all.length
      : 0.3

  let dateLabel = row.date
  if (typeof dateLabel === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateLabel)) {
    const d = new Date(dateLabel + 'T12:00:00')
    dateLabel = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  return {
    ...row,
    date: dateLabel,
    likely,
    low: Number(row.low),
    high: Number(row.high),
    baseline: Number(row.baseline ?? avgBaseline),
    isPeak: index === peakIdx,
  }
}

function normalizeForecastArray(rows) {
  if (!Array.isArray(rows)) return rows
  return rows.map((row, i, all) => normalizeForecastPoint(row, i, all))
}

/** Map /api/map cell → RiskMap zone (+ synthetic exposure for popup). */
export function normalizeMapZone(z) {
  const loans = Number(z.loan_count ?? 0)
  return {
    lat: Number(z.lat),
    lon: Number(z.lon),
    risk_score: Number(z.risk_score),
    risk_label: z.risk_label,
    loan_count: loans,
    exposure: z.exposure_usd != null ? Number(z.exposure_usd) : loans * 1_200_000,
  }
}

function tierToPortfolioTier(tier) {
  const t = String(tier || '').toLowerCase()
  if (t === 'high') return 'HIGH'
  if (t === 'moderate') return 'MODERATE'
  return 'LOW'
}

/** Map portfolio API → table rows + summary meta. */
export function mapPortfolioResponse(payload) {
  if (!payload?.top_loans) return { rows: [], meta: null }
  const rows = payload.top_loans.map(t => ({
    id: t.loan_id,
    location:
      t.address && String(t.address).trim()
        ? t.address
        : `${Number(t.lat).toFixed(2)}°, ${Number(t.lon).toFixed(2)}°`,
    type: t.property_type,
    value: t.value_usd,
    risk: t.risk_score,
    tier: tierToPortfolioTier(t.exposure_tier),
  }))
  const totalExposure = (payload.by_type || []).reduce((s, x) => s + x.exposure_usd, 0)
  const counts = { HIGH: 0, MODERATE: 0, LOW: 0 }
  ;(payload.by_tier || []).forEach(x => {
    const k = tierToPortfolioTier(x.tier)
    if (k === 'HIGH') counts.HIGH += x.loan_count
    else if (k === 'MODERATE') counts.MODERATE += x.loan_count
    else counts.LOW += x.loan_count
  })
  const meta = {
    totalLoans: payload.total_loans,
    totalExposure,
    atRiskUsd: payload.total_at_risk_usd,
    atRiskLoans: payload.at_risk_loans,
    counts,
  }
  return { rows, meta }
}

/** Briefing API returns a single memo string; UI expects paragraphs + actions. */
function normalizeBriefingPayload(data) {
  if (!data) return data
  const memoText = data.memo
  if (typeof memoText !== 'string') return data

  const memo = memoText
    .split(/\n\n+/)
    .map(p => p.trim())
    .filter(Boolean)

  const defaultActions = [
    {
      n: 1,
      title: 'Review high-risk grid cells',
      desc: 'Align collateral and insurance reviews with cells above portfolio risk thresholds.',
    },
    {
      n: 2,
      title: 'Monitor moderate/high exposure tiers',
      desc: 'Track concentration and dollar exposure in elevated tiers through the forecast window.',
    },
    {
      n: 3,
      title: 'Re-run scenario after forecast updates',
      desc: 'Use Scenario Explorer when wind or humidity assumptions change materially.',
    },
  ]

  return {
    memo: memo.length ? memo : [memoText],
    actions: data.actions ?? defaultActions,
    cached: data.cached,
    generated_at: data.generated_at,
  }
}

export const api = {
  getHealth: () => API.get('/health'),
  getForecast: () => API.get('/api/forecast'),
  getMapData: () => API.get('/api/map'),
  getPortfolio: () => API.get('/api/portfolio'),
  getAnomalies: () => API.get('/api/anomalies'),
  getBriefing: () => API.post('/api/briefing'),
  runScenario: body =>
    API.post('/api/scenario', {
      wind_multiplier: body.wind_multiplier ?? body.wind ?? 1,
      humidity_delta: body.humidity_delta ?? body.humidity ?? 0,
    }),
}

export default api

// ── Mock data (fallback) ─────────────────────────────────────────────────────

const DATES = ['Apr 11', 'Apr 12', 'Apr 13', 'Apr 14', 'Apr 15', 'Apr 16', 'Apr 17']

export const MOCK_FORECAST = DATES.map((date, i) => ({
  date,
  low: [0.1, 0.13, 0.18, 0.24, 0.28, 0.21, 0.14][i],
  likely: [0.28, 0.34, 0.44, 0.58, 0.72, 0.54, 0.36][i],
  high: [0.46, 0.55, 0.66, 0.79, 0.91, 0.72, 0.52][i],
  baseline: 0.3,
  isPeak: i === 4,
}))

export const MOCK_MAP = (() => {
  const zones = []
  const seed = n => ((n * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
  let id = 1
  for (let lat = 33.7; lat <= 34.4; lat += 0.1) {
    for (let lng = -118.7; lng <= -117.7; lng += 0.1) {
      const s = seed(id * 7 + 3)
      const risk = Math.min(0.99, Math.max(0.05, s * 0.95 + (lat > 34.1 ? 0.15 : 0)))
      zones.push({
        id,
        lat: +(lat + (seed(id) - 0.5) * 0.05).toFixed(4),
        lon: +(lng + (seed(id * 3) - 0.5) * 0.05).toFixed(4),
        risk_score: +risk.toFixed(2),
        risk_label: risk >= 0.65 ? 'Very High' : risk >= 0.4 ? 'Moderate' : 'Low',
        loan_count: Math.floor(seed(id * 11) * 18) + 1,
        exposure: Math.floor(seed(id * 13) * 20 + 5) * 1_000_000,
      })
      id++
    }
  }
  return zones.slice(0, 143)
})()

export const MOCK_PORTFOLIO = [
  { id: 'LA-00291', location: 'Malibu Canyon Rd', type: 'Residential', value: 4200000, risk: 0.91, tier: 'HIGH' },
  { id: 'LA-00312', location: 'Topanga Canyon Blvd', type: 'Residential', value: 2850000, risk: 0.87, tier: 'HIGH' },
  { id: 'LA-00188', location: 'Mulholland Dr', type: 'Commercial', value: 9100000, risk: 0.82, tier: 'HIGH' },
  { id: 'LA-00455', location: 'Angeles Crest Hwy', type: 'Industrial', value: 3400000, risk: 0.79, tier: 'HIGH' },
  { id: 'LA-00601', location: 'Sierra Madre Ave', type: 'Residential', value: 1950000, risk: 0.67, tier: 'HIGH' },
  { id: 'LA-00219', location: 'Laurel Canyon Blvd', type: 'Commercial', value: 6200000, risk: 0.61, tier: 'MODERATE' },
  { id: 'LA-00374', location: 'Cahuenga Pass', type: 'Residential', value: 3100000, risk: 0.55, tier: 'MODERATE' },
  { id: 'LA-00522', location: 'La Tuna Canyon', type: 'Industrial', value: 2200000, risk: 0.49, tier: 'MODERATE' },
  { id: 'LA-00089', location: 'Burbank Hills', type: 'Residential', value: 1800000, risk: 0.43, tier: 'MODERATE' },
  { id: 'LA-00741', location: 'Verdugo Mountains', type: 'Commercial', value: 4750000, risk: 0.38, tier: 'MODERATE' },
  { id: 'LA-00165', location: 'San Fernando Valley', type: 'Residential', value: 890000, risk: 0.27, tier: 'LOW' },
  { id: 'LA-00832', location: 'Glendale Foothills', type: 'Residential', value: 1200000, risk: 0.21, tier: 'LOW' },
  { id: 'LA-00410', location: 'Pasadena East', type: 'Commercial', value: 3300000, risk: 0.18, tier: 'LOW' },
  { id: 'LA-00267', location: 'Arcadia Residential', type: 'Residential', value: 2100000, risk: 0.14, tier: 'LOW' },
  { id: 'LA-00993', location: 'Pomona Business Pk', type: 'Industrial', value: 5600000, risk: 0.11, tier: 'LOW' },
]

export const MOCK_ANOMALIES = [
  { id: 'ANO-1', zone: 'Malibu Canyon (Zone 7)', score: 0.91, loans: 12, delta: '+0.18 in 24h' },
  { id: 'ANO-2', zone: 'Topanga–Mulholland (Zone 14)', score: 0.87, loans: 8, delta: '+0.12 in 24h' },
]

export const MOCK_BRIEFING = {
  memo: [
    `Current meteorological data indicates a critically elevated fire-weather pattern across LA County's northern and western grid zones. The convergence of sustained offshore (Santa Ana) winds at 35–42 mph, relative humidity at 8–12%, and a 47-day precipitation deficit creates conditions consistent with historical major fire events.`,
    `Portfolio modeling identifies $127.4M in high-tier loan exposure concentrated in Zones 7, 14, and 22, representing 42% of the county portfolio on 5.8% of geographic coverage. The April 15 peak forecast (score: 0.91) aligns with a forecast wind acceleration event that is expected to persist for 18–22 hours.`,
    `Machine learning ensemble models (XGBoost + LSTM) incorporating NOAA RAWS station data, MODIS satellite fuel moisture, and topographic slope analysis have produced this forecast at 87% confidence. Recommend immediate review of renewal clauses for all HIGH-tier properties ahead of the forecast peak window.`,
  ],
  actions: [
    { n: 1, title: 'Trigger clause review', desc: 'Initiate policy review for 17 HIGH-tier properties with renewal dates within 30 days of April 15.' },
    { n: 2, title: 'Activate parametric monitoring', desc: 'Set automated alerts for sustained wind speed exceeding 38 mph at RAWS stations KLA & MBU.' },
    { n: 3, title: 'Claims team standby', desc: 'Pre-position claims adjusters in Malibu and Topanga regions starting April 13 at 18:00 PST.' },
  ],
}

const fallback = mock => () => Promise.resolve({ data: mock })

export const fetchForecast = () =>
  api
    .getForecast()
    .then(res => ({
      ...res,
      data: normalizeForecastArray(res.data),
    }))
    .catch(fallback(MOCK_FORECAST.map((row, i, all) => normalizeForecastPoint(row, i, all))))

export const fetchMap = () =>
  api
    .getMapData()
    .then(res => ({
      ...res,
      data: Array.isArray(res.data) ? res.data.map(normalizeMapZone) : res.data,
    }))
    .catch(fallback(MOCK_MAP))

export const fetchPortfolio = () =>
  api
    .getPortfolio()
    .then(res => {
      const { rows, meta } = mapPortfolioResponse(res.data || {})
      if (!rows.length) return Promise.reject(new Error('empty portfolio'))
      return { ...res, data: rows, portfolioMeta: meta }
    })
    .catch(() => Promise.resolve({ data: MOCK_PORTFOLIO, portfolioMeta: null }))

export const fetchAnomalies = () =>
  api
    .getAnomalies()
    .then(res => ({
      ...res,
      data: Array.isArray(res.data)
        ? res.data.map((a, i) => ({
            id: `ano-${i}`,
            zone: a.date,
            score: a.score,
            loans: '—',
            delta: a.alert_text || `${a.pct_above_avg}% vs 7d avg`,
          }))
        : res.data,
    }))
    .catch(fallback(MOCK_ANOMALIES))

export const fetchBriefing = () =>
  api
    .getBriefing()
    .then(res => ({
      ...res,
      data: normalizeBriefingPayload(res.data) || MOCK_BRIEFING,
    }))
    .catch(fallback(MOCK_BRIEFING))

export const postScenario = params =>
  api
    .runScenario(params)
    .then(res => {
      const daily = res.data?.daily_forecast
      const chart = Array.isArray(daily)
        ? normalizeForecastArray(daily)
        : []
      return { ...res, data: chart, scenario: res.data }
    })
    .catch(() =>
      Promise.resolve({
        data: MOCK_FORECAST.map((row, i, all) => normalizeForecastPoint(row, i, all)),
        scenario: null,
      })
    )
