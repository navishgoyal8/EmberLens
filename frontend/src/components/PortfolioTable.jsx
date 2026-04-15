import { useState, useEffect } from 'react'
import { fetchPortfolio, MOCK_PORTFOLIO } from '../api/client'
import LoadingSkeleton from './LoadingSkeleton'

const TIERS = { HIGH: 'risk-pill-high', MODERATE: 'risk-pill-moderate', LOW: 'risk-pill-low' }
const TIER_DOT = { HIGH: '#ef4444', MODERATE: '#f97316', LOW: '#22c55e' }

const COLS = [
  { key: 'id',       label: 'Loan ID',       sortable: true  },
  { key: 'location', label: 'Location',       sortable: true  },
  { key: 'type',     label: 'Property Type',  sortable: true  },
  { key: 'value',    label: 'Loan Value',     sortable: true  },
  { key: 'risk',     label: 'Risk Score',     sortable: true  },
  { key: 'tier',     label: 'Exposure Tier',  sortable: true  },
]

function fmt(n) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)
}

export default function PortfolioTable() {
  const [rows, setRows] = useState([])
  const [portfolioMeta, setPortfolioMeta] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sortKey, setSortKey] = useState('risk')
  const [sortDir, setSortDir] = useState('desc')

  useEffect(() => {
    fetchPortfolio().then(r => {
      setRows(Array.isArray(r.data) ? r.data : MOCK_PORTFOLIO)
      setPortfolioMeta(r.portfolioMeta ?? null)
      setLoading(false)
    })
  }, [])

  const handleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('desc') }
  }

  const sorted = [...rows].sort((a, b) => {
    const av = a[sortKey], bv = b[sortKey]
    const cmp = typeof av === 'string' ? av.localeCompare(bv) : av - bv
    return sortDir === 'asc' ? cmp : -cmp
  })

  // Summary stats (prefer API aggregates when available)
  const total =
    portfolioMeta?.totalExposure ??
    rows.reduce((s, r) => s + r.value, 0)
  const counts = portfolioMeta?.counts ?? (() => {
    const c = { HIGH: 0, MODERATE: 0, LOW: 0 }
    rows.forEach(r => {
      if (c[r.tier] !== undefined) c[r.tier]++
    })
    return c
  })()

  return (
    <div id="portfolio">
      {/* Summary row */}
      <div style={{
        display:       'flex',
        alignItems:    'center',
        gap:           40,
        padding:       '20px 24px 16px',
        borderBottom:  '1px solid #1a1a1a',
      }}>
        <SumStat label="Total Loans"   value={portfolioMeta?.totalLoans ?? rows.length} />
        <div style={{ width: 1, height: 32, background: '#1a1a1a' }} />
        <SumStat label="Total Exposure" value={fmt(total)} accent />
        <div style={{ width: 1, height: 32, background: '#1a1a1a' }} />
        <div style={{ display: 'flex', gap: 24 }}>
          {Object.entries(counts).map(([tier, n]) => (
            <div key={tier} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: TIER_DOT[tier] }} />
              <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)' }}>{n} {tier.charAt(0) + tier.slice(1).toLowerCase()}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <LoadingSkeleton key={i} height={16} width={`${85 - i * 5}%`} />
          ))}
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                {COLS.map(col => (
                  <th
                    key={col.key}
                    onClick={() => col.sortable && handleSort(col.key)}
                    style={{ cursor: col.sortable ? 'pointer' : 'default' }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      {col.label}
                      {sortKey === col.key && (
                        <span style={{ color: '#f97316', fontSize: 9 }}>{sortDir === 'asc' ? '▲' : '▼'}</span>
                      )}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map(row => (
                <tr key={row.id}>
                  <td>
                    <span className="mono" style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>{row.id}</span>
                  </td>
                  <td style={{ color: '#fff', fontWeight: 500 }}>{row.location}</td>
                  <td style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>{row.type}</td>
                  <td>
                    <span className="mono" style={{ fontWeight: 600 }}>{fmt(row.value)}</span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{
                        width: 6, height: 6, borderRadius: '50%',
                        background: TIER_DOT[row.tier],
                        flexShrink: 0,
                      }} />
                      <span className="mono" style={{ fontWeight: 600, fontSize: 13, color: TIER_DOT[row.tier] }}>
                        {row.risk.toFixed(2)}
                      </span>
                    </div>
                  </td>
                  <td>
                    <span className={`risk-pill ${TIERS[row.tier]}`}>{row.tier}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function SumStat({ label, value, accent }) {
  return (
    <div>
      <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', fontWeight: 500, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 2 }}>{label}</p>
      <p style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.03em', color: accent ? '#f97316' : '#fff', fontVariantNumeric: 'tabular-nums' }}>{value}</p>
    </div>
  )
}
