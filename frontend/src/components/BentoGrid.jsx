import { useEffect, useRef, useState } from 'react'
import RiskMap from './RiskMap'
import ForecastChart from './ForecastChart'
import { fetchForecast, fetchAnomalies, MOCK_FORECAST, MOCK_ANOMALIES } from '../api/client'
import { SkeletonCard } from './LoadingSkeleton'

// Intersection-observer fade-up hook
function useFadeUp(delay = 0) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); obs.disconnect() } },
      { threshold: 0.08 }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  return { ref, style: { opacity: visible ? 1 : 0, transform: visible ? 'none' : 'translateY(24px)', transition: `opacity 0.55s ease ${delay}ms, transform 0.55s ease ${delay}ms` } }
}

// Exposure breakdown bar
function ExposureBar() {
  const segments = [
    { label: 'Residential', pct: 54, color: '#f97316' },
    { label: 'Commercial',  pct: 31, color: 'rgba(249,115,22,0.55)' },
    { label: 'Industrial',  pct: 15, color: 'rgba(249,115,22,0.25)' },
  ]
  return (
    <div>
      {/* Stacked bar */}
      <div style={{ display: 'flex', height: 6, borderRadius: 99, overflow: 'hidden', gap: 2, marginBottom: 12 }}>
        {segments.map(s => (
          <div key={s.label} style={{ width: `${s.pct}%`, background: s.color, borderRadius: 99 }} />
        ))}
      </div>
      {/* Legend */}
      <div style={{ display: 'flex', gap: 16 }}>
        {segments.map(s => (
          <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: s.color }} />
            <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)' }}>{s.pct}% {s.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// Early warning item
function AlertRow({ zone, score, loans, delta }) {
  return (
    <div style={{
      display:      'flex',
      alignItems:   'center',
      gap:          12,
      padding:      '12px 0',
      borderBottom: '1px solid #1a1a1a',
    }}>
      {/* Pulse indicator */}
      <div style={{ position: 'relative', width: 10, height: 10, flexShrink: 0 }}>
        <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: '#ef4444' }} />
        <div style={{
          position:     'absolute', inset: 0, borderRadius: '50%',
          background:   '#ef4444', opacity: 0.4,
          animation:    'pulseDot 2s ease-in-out infinite',
        }} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: 12, fontWeight: 600, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{zone}</p>
        <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', marginTop: 1 }}>{loans} loans · {delta}</p>
      </div>
      <span className="mono" style={{ fontSize: 14, fontWeight: 700, color: '#ef4444', flexShrink: 0 }}>{score.toFixed(2)}</span>
    </div>
  )
}

export default function BentoGrid() {
  const [forecast,  setForecast]  = useState([])
  const [anomalies, setAnomalies] = useState([])
  const [loading,   setLoading]   = useState(true)

  useEffect(() => {
    Promise.all([fetchForecast(), fetchAnomalies()]).then(([f, a]) => {
      setForecast(Array.isArray(f.data) ? f.data : MOCK_FORECAST)
      setAnomalies(Array.isArray(a.data) ? a.data : MOCK_ANOMALIES)
      setLoading(false)
    })
  }, [])

  const fade0 = useFadeUp(0)
  const fade1 = useFadeUp(80)
  const fade2 = useFadeUp(160)
  const fade3 = useFadeUp(200)
  const fade4 = useFadeUp(280)

  return (
    <section style={{ padding: '80px 48px', maxWidth: 1440, margin: '0 auto' }}>
      <div style={{
        display:             'grid',
        gridTemplateColumns: '1fr 1fr 340px',
        gridTemplateRows:    'auto auto auto',
        gap:                 16,
      }}>

        {/* ── CARD 1: Risk Map (2 cols wide, tall) ── */}
        <div
          ref={fade0.ref}
          className="bento-card"
          style={{ ...fade0.style, gridColumn: '1 / 3', gridRow: '1 / 3', minHeight: 480 }}
        >
          <RiskMap />
        </div>

        {/* ── CARD 2: 7-day forecast (right column, top) ── */}
        <div
          ref={fade1.ref}
          className="bento-card"
          style={{ ...fade1.style, gridColumn: '3', gridRow: '1', minHeight: 240 }}
        >
          {loading
            ? <SkeletonCard height={240} />
            : <ForecastChart data={forecast} compact />
          }
        </div>

        {/* ── CARD 3: Portfolio exposure (right column, mid) ── */}
        <div
          ref={fade2.ref}
          className="bento-card"
          style={{ ...fade2.style, gridColumn: '3', gridRow: '2', padding: '20px' }}
        >
          <p className="label">Portfolio Exposure</p>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, margin: '10px 0 16px' }}>
            <span style={{ fontSize: 32, fontWeight: 700, letterSpacing: '-0.04em', color: '#fff', fontVariantNumeric: 'tabular-nums' }}>
              $305.7M
            </span>
            <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>at risk</span>
          </div>
          <ExposureBar />
          <div style={{ display: 'flex', gap: 24, marginTop: 16 }}>
            <div>
              <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', marginBottom: 2 }}>Loans</p>
              <p style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.03em' }}>471</p>
            </div>
            <div>
              <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', marginBottom: 2 }}>Avg LTV</p>
              <p style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.03em' }}>68%</p>
            </div>
            <div>
              <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', marginBottom: 2 }}>Zones</p>
              <p style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.03em' }}>143</p>
            </div>
          </div>
        </div>

        {/* ── CARD 4: Early warnings (bottom left 2 cols) ── */}
        <div
          ref={fade3.ref}
          className="bento-card"
          style={{ ...fade3.style, gridColumn: '1 / 3', padding: '20px 24px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <p className="label">Early Warnings</p>
            <span className="risk-pill risk-pill-high">{anomalies.length} Active</span>
          </div>
          {anomalies.length === 0 ? (
            <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.3)', paddingTop: 12 }}>No active alerts.</p>
          ) : (
            anomalies.map(a => <AlertRow key={a.id} {...a} />)
          )}
        </div>

        {/* ── CARD 5: AI Briefing teaser (bottom right) ── */}
        <div
          ref={fade4.ref}
          className="bento-card"
          style={{ ...fade4.style, gridColumn: '3', padding: '20px' }}
        >
          <p className="label">AI Signal</p>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.55)', lineHeight: 1.65, marginTop: 10 }}>
            Convergence of offshore winds and 47-day precipitation deficit creates
            <span style={{ color: '#fff', fontWeight: 500 }}> critical fire-weather conditions </span>
            through April 15. Peak risk score forecast: <span style={{ color: '#ef4444', fontWeight: 700, fontFamily: 'monospace' }}>0.91</span>.
          </p>
          <a href="#briefing" style={{
            display:     'inline-flex',
            alignItems:  'center',
            gap:         6,
            marginTop:   16,
            fontSize:    12,
            color:       '#f97316',
            fontWeight:  500,
            textDecoration: 'none',
          }}>
            Read full briefing
            <span style={{ fontSize: 14 }}>→</span>
          </a>
        </div>

      </div>
    </section>
  )
}
