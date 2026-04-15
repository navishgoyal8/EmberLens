import { useState, useEffect, useRef, useCallback } from 'react'
import { postScenario, MOCK_FORECAST } from '../api/client'
import ForecastChart from './ForecastChart'

const WIND_MIN = 0.5, WIND_MAX = 2.0
/** Matches backend `humidity_delta` (-30 … +30). */
const HUM_MIN = -30
const HUM_MAX = 30

function Slider({ label, value, min, max, step = 0.1, unit, format, onChange }) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)', fontWeight: 500 }}>{label}</p>
        <span className="mono" style={{ fontSize: 14, fontWeight: 700, color: '#f97316' }}>
          {format ? format(value) : value}{unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={e => onChange(Number(e.target.value))}
        style={{
          background: `linear-gradient(to right, #f97316 0%, #f97316 ${pct}%, #222 ${pct}%, #222 100%)`,
        }}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 5 }}>
        <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.2)' }}>{min}{unit}</span>
        <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.2)' }}>{max}{unit}</span>
      </div>
    </div>
  )
}

function SummaryText({ wind, humidity, data }) {
  const peak = data.reduce((m, d) => d.likely > (m?.likely ?? 0) ? d : m, null)
  const isHigh = peak?.likely >= 0.65

  if (wind === 1.0 && humidity === 0) {
    return <span>Base case scenario. Current meteorological conditions persist unchanged through the 7-day window.</span>
  }
  if (wind > 1.4 && humidity < -15) {
    return <span>Extreme compound scenario. Accelerated wind combined with severe humidity reduction creates <strong style={{ color: '#ef4444' }}>critical fire-weather conditions</strong> through April 15. Portfolio exposure at maximum risk.</span>
  }
  if (wind > 1.4) {
    return <span>Elevated wind scenario ({wind.toFixed(1)}× baseline). Offshore Santa Ana flow amplification significantly increases spotting distance and fire spread rate in Malibu and Topanga zones.</span>
  }
  if (humidity < -15) {
    return <span>Severe drying scenario. Relative humidity change of {humidity}% points pushes fine fuel moisture below critical threshold, increasing ignition probability across HIGH-tier zones.</span>
  }
  if (humidity > 15) {
    return <span>Moistening scenario. Humidity increase of +{humidity}% points raises fuel moisture and typically lowers spread potential versus the baseline window.</span>
  }
  if (wind < 0.8) {
    return <span>Reduced wind scenario ({wind.toFixed(1)}× baseline). Lower Fosberg Fire Weather Index reduces peak risk score. {peak ? `Forecast peak drops to ${peak.likely.toFixed(2)} on ${peak.date}.` : ''}</span>
  }
  return <span>Modified scenario. Peak likely score: <strong style={{ color: isHigh ? '#ef4444' : '#f97316' }}>{peak?.likely?.toFixed(2)}</strong> on {peak?.date}.</span>
}

export default function ScenarioExplorer() {
  const [wind, setWind]         = useState(1.0)
  const [humidity, setHumidity] = useState(0)
  const [chartData, setChartData] = useState(MOCK_FORECAST)
  const [loading, setLoading]   = useState(false)
  const debounceRef = useRef(null)

  const runScenario = useCallback((w, h) => {
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      setLoading(true)
      try {
        const r = await postScenario({ wind: w, humidity: h })
        setChartData(Array.isArray(r.data) ? r.data : MOCK_FORECAST)
      } finally {
        setLoading(false)
      }
    }, 350)
  }, [])

  useEffect(() => { runScenario(wind, humidity) }, [wind, humidity, runScenario])

  const handleWind = v     => { setWind(v);     runScenario(v, humidity) }
  const handleHum  = v     => { setHumidity(v); runScenario(wind, v)     }
  const reset      = ()    => { setWind(1.0); setHumidity(0); }

  return (
    <div id="scenarios" style={{ padding: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <p className="label">Scenario Explorer</p>
          <p style={{ fontSize: 15, fontWeight: 600, letterSpacing: '-0.02em', color: '#fff', marginTop: 2 }}>
            What-If Analysis
          </p>
        </div>
        <button
          onClick={reset}
          style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
        >
          Reset to baseline
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: 32, alignItems: 'start' }}>
        {/* Controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          <Slider
            label="Wind speed multiplier"
            value={wind}
            min={WIND_MIN}
            max={WIND_MAX}
            step={0.05}
            unit="×"
            format={v => v.toFixed(2)}
            onChange={handleWind}
          />
          <Slider
            label="Humidity delta (% points)"
            value={humidity}
            min={HUM_MIN}
            max={HUM_MAX}
            step={1}
            unit="%"
            format={v => (v >= 0 ? `+${v}` : `${v}`)}
            onChange={handleHum}
          />

          {/* Scenario summary */}
          <div style={{
            padding:      '14px 16px',
            background:   '#111',
            border:       '1px solid #1a1a1a',
            borderRadius: 10,
            fontSize:     12,
            lineHeight:   1.65,
            color:        'rgba(255,255,255,0.5)',
          }}>
            <p className="label" style={{ marginBottom: 8 }}>Gemini interpretation</p>
            <SummaryText wind={wind} humidity={humidity} data={chartData} />
          </div>
        </div>

        {/* Live chart */}
        <div style={{
          background:   '#0d0d0d',
          border:       '1px solid #1a1a1a',
          borderRadius: 12,
          height:       300,
          opacity:      loading ? 0.6 : 1,
          transition:   'opacity 0.2s',
        }}>
          <ForecastChart data={chartData} compact />
        </div>
      </div>
    </div>
  )
}
