import { useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import RiskMap from '../components/RiskMap'
import ForecastChart from '../components/ForecastChart'
import AIBriefing from '../components/AIBriefing'
import PortfolioTable from '../components/PortfolioTable'
import ScenarioExplorer from '../components/ScenarioExplorer'
import { useEffect } from 'react'
import { fetchForecast, fetchAnomalies, MOCK_FORECAST, MOCK_ANOMALIES } from '../api/client'

const TABS = [
  { id: 'map',       label: 'Risk Map'    },
  { id: 'forecast',  label: 'Forecast'    },
  { id: 'briefing',  label: 'AI Briefing' },
  { id: 'portfolio', label: 'Portfolio'   },
  { id: 'scenarios', label: 'Scenarios'   },
]

function Tab({ id, label, active, onClick, hasAlert }) {
  return (
    <button
      onClick={() => onClick(id)}
      style={{
        display:       'flex',
        alignItems:    'center',
        gap:           6,
        padding:       '8px 16px',
        background:    'none',
        border:        'none',
        borderBottom:  active ? '1px solid #f97316' : '1px solid transparent',
        color:         active ? '#fff' : 'rgba(255,255,255,0.4)',
        fontSize:      13,
        fontWeight:    active ? 600 : 400,
        cursor:        'pointer',
        letterSpacing: '-0.01em',
        transition:    'color 0.15s',
        whiteSpace:    'nowrap',
        flexShrink:    0,
      }}
    >
      {label}
      {hasAlert && (
        <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#ef4444', marginTop: -1 }} />
      )}
    </button>
  )
}

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState('map')
  const [forecast, setForecast]   = useState([])
  const [anomalyCount, setAnomalyCount] = useState(0)

  useEffect(() => {
    fetchForecast().then(r  => setForecast(Array.isArray(r.data) ? r.data : MOCK_FORECAST))
    fetchAnomalies().then(r => setAnomalyCount((Array.isArray(r.data) ? r.data : MOCK_ANOMALIES).length))
  }, [])

  const peak = forecast.reduce((m, d) => d.likely > (m?.likely ?? 0) ? d : m, null)

  return (
    <div style={{ background: '#080808', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      {/* Sub-header */}
      <div style={{
        marginTop:      56,
        borderBottom:   '1px solid #1a1a1a',
        background:     'rgba(8,8,8,0.98)',
        position:       'sticky',
        top:            56,
        zIndex:         90,
      }}>
        {/* Title row */}
        <div style={{
          display:        'flex',
          alignItems:     'center',
          justifyContent: 'space-between',
          padding:        '12px 32px 0',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2">
                <path d="M19 12H5M12 19l-7-7 7-7"/>
              </svg>
              <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)' }}>Back</span>
            </Link>
            <div style={{ width: 1, height: 16, background: '#222' }} />
            <span style={{ fontSize: 14, fontWeight: 600, color: '#fff', letterSpacing: '-0.02em' }}>Live Dashboard</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c55e', animation: 'pulseDot 2s ease-in-out infinite' }} />
              <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)' }}>Live</span>
            </div>
          </div>

          {/* Quick stats */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
            {anomalyCount > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#ef4444' }} />
                <span style={{ fontSize: 12, color: '#ef4444', fontWeight: 600 }}>{anomalyCount} Warning{anomalyCount > 1 ? 's' : ''}</span>
              </div>
            )}
            {peak && (
              <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)' }}>
                Peak: <span style={{ color: '#ef4444', fontFamily: 'monospace', fontWeight: 700 }}>{peak.likely.toFixed(2)}</span>
                {' '}<span style={{ color: 'rgba(255,255,255,0.2)' }}>on {peak.date}</span>
              </span>
            )}
            <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.2)', fontFamily: 'monospace' }}>
              {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
            </span>
          </div>
        </div>

        {/* Tab bar */}
        <div style={{ display: 'flex', padding: '0 32px', overflowX: 'auto' }}>
          {TABS.map(t => (
            <Tab
              key={t.id}
              {...t}
              active={activeTab === t.id}
              onClick={setActiveTab}
              hasAlert={t.id === 'briefing' && anomalyCount > 0}
            />
          ))}
        </div>
      </div>

      {/* Content area */}
      <main style={{ flex: 1, padding: '0 32px 48px', marginTop: 16 }}>
        {activeTab === 'map' && (
          <div className="bento-card" style={{ height: 'calc(100vh - 200px)', minHeight: 500 }}>
            <RiskMap />
          </div>
        )}

        {activeTab === 'forecast' && (
          <div className="bento-card" style={{ height: 'calc(100vh - 200px)', minHeight: 480 }}>
            <ForecastChart data={forecast} />
          </div>
        )}

        {activeTab === 'briefing' && (
          <div className="bento-card">
            <AIBriefing />
          </div>
        )}

        {activeTab === 'portfolio' && (
          <div className="bento-card" style={{ overflow: 'hidden' }}>
            <PortfolioTable />
          </div>
        )}

        {activeTab === 'scenarios' && (
          <div className="bento-card">
            <ScenarioExplorer />
          </div>
        )}
      </main>
    </div>
  )
}
