import { useState, useEffect } from 'react'
import { fetchBriefing, MOCK_BRIEFING } from '../api/client'
import { SkeletonBlock } from './LoadingSkeleton'

function GeminiIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" fill="rgba(249,115,22,0.2)" stroke="#f97316" strokeWidth="1.5"/>
      <path d="M12 6l1.5 4.5H18l-3.75 2.75L15.75 18 12 15.25 8.25 18l1.5-4.75L6 10.5h4.5L12 6z" fill="#f97316"/>
    </svg>
  )
}

export default function AIBriefing() {
  const [data, setData]       = useState(null)
  const [loading, setLoading] = useState(true)
  const [ts, setTs]           = useState(null)

  const load = () => {
    setLoading(true)
    fetchBriefing().then(r => {
      setData(r.data || MOCK_BRIEFING)
      const g = r.data?.generated_at
      setTs(g ? new Date(g) : new Date())
      setLoading(false)
    })
  }

  useEffect(load, [])

  const d = data || MOCK_BRIEFING

  return (
    <div id="briefing" style={{ padding: '24px' }}>
      {/* Card header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <GeminiIcon />
          <div>
            <p className="label">Gemini AI Briefing</p>
            <p style={{ fontSize: 15, fontWeight: 600, letterSpacing: '-0.02em', color: '#fff', marginTop: 2 }}>
              Daily Risk Memorandum
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          {ts && (
            <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.25)', fontFamily: 'monospace' }}>
              {data?.cached ? 'Cached · ' : ''}
              Generated {ts.toLocaleString('en-GB', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' })}
            </span>
          )}
          <button
            onClick={load}
            style={{
              display:    'flex',
              alignItems: 'center',
              gap:        6,
              background: 'none',
              border:     'none',
              color:      '#f97316',
              fontSize:   12,
              fontWeight: 500,
              cursor:     'pointer',
              padding:    '4px 0',
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M1 4v6h6M23 20v-6h-6"/>
              <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"/>
            </svg>
            Regenerate
          </button>
        </div>
      </div>

      {/* Body */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 32 }}>
        {/* Memo */}
        <div>
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <SkeletonBlock rows={4} gap={8} />
              <SkeletonBlock rows={3} gap={8} />
              <SkeletonBlock rows={3} gap={8} />
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {(Array.isArray(d.memo) ? d.memo : [d.memo]).map((para, i) => (
                <p key={i} style={{
                  fontSize:   13.5,
                  lineHeight: 1.75,
                  color:      'rgba(255,255,255,0.72)',
                  letterSpacing: '0.005em',
                }}>
                  {para}
                </p>
              ))}
            </div>
          )}
        </div>

        {/* Action items */}
        <div>
          <p className="label" style={{ marginBottom: 16 }}>Recommended Actions</p>
          {loading ? (
            <SkeletonBlock rows={9} gap={10} />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {d.actions.map((action, i) => (
                <div
                  key={i}
                  style={{
                    display:      'flex',
                    gap:          14,
                    padding:      '16px 0',
                    borderBottom: i < d.actions.length - 1 ? '1px solid #1a1a1a' : 'none',
                  }}
                >
                  {/* Number badge */}
                  <div style={{
                    width:          24,
                    height:         24,
                    borderRadius:   '50%',
                    background:     'rgba(249,115,22,0.12)',
                    border:         '1px solid rgba(249,115,22,0.2)',
                    color:          '#f97316',
                    fontSize:       11,
                    fontWeight:     700,
                    display:        'flex',
                    alignItems:     'center',
                    justifyContent: 'center',
                    flexShrink:     0,
                    marginTop:      1,
                  }}>
                    {action.n}
                  </div>
                  <div>
                    <p style={{ fontSize: 13, fontWeight: 600, color: '#fff', letterSpacing: '-0.01em', marginBottom: 4 }}>
                      {action.title}
                    </p>
                    <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', lineHeight: 1.6 }}>
                      {action.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Confidence badge */}
          {!loading && (
            <div style={{
              marginTop:    20,
              padding:      '10px 14px',
              background:   'rgba(249,115,22,0.06)',
              border:       '1px solid rgba(249,115,22,0.12)',
              borderRadius: 8,
            }}>
              <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', marginBottom: 3 }}>Model confidence</p>
              <p style={{ fontSize: 20, fontWeight: 700, color: '#f97316', letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums' }}>
                87%
              </p>
              <p style={{ fontSize: 10, color: 'rgba(255,255,255,0.25)', marginTop: 3 }}>
                XGBoost + LSTM ensemble · NOAA RAWS
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
