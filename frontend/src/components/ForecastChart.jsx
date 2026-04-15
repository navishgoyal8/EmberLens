import { useState, useEffect } from 'react'
import {
  AreaChart, Area, Line, LineChart, ComposedChart,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ReferenceLine, ResponsiveContainer, Dot,
} from 'recharts'

// Custom pulsing dot for peak day
function PeakDot(props) {
  const { cx, cy, payload } = props
  if (!payload?.isPeak) return null
  return (
    <g>
      {/* Outer pulse ring */}
      <circle cx={cx} cy={cy} r={10} fill="none" stroke="#ef4444" strokeWidth={1.5} opacity={0.4}>
        <animate attributeName="r" from="8" to="18" dur="2s" repeatCount="indefinite" />
        <animate attributeName="opacity" from="0.5" to="0" dur="2s" repeatCount="indefinite" />
      </circle>
      {/* Core dot */}
      <circle cx={cx} cy={cy} r={5} fill="#ef4444" stroke="#080808" strokeWidth={2} />
    </g>
  )
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  const isPeak = payload[0]?.payload?.isPeak
  return (
    <div style={{
      background: '#111',
      border: '1px solid #222',
      borderRadius: 10,
      padding: '10px 14px',
      minWidth: 150,
    }}>
      <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', marginBottom: 8, fontWeight: 500 }}>
        {label}{isPeak ? ' — PEAK DAY' : ''}
      </p>
      {isPeak && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#ef4444' }} />
          <span style={{ fontSize: 11, color: '#ef4444', fontWeight: 600, letterSpacing: '0.04em' }}>HIGHEST RISK</span>
        </div>
      )}
      {[
        { key: 'high',     label: 'High band',   color: 'rgba(249,115,22,0.9)' },
        { key: 'likely',   label: 'Likely',       color: '#f97316'              },
        { key: 'low',      label: 'Low band',     color: 'rgba(249,115,22,0.5)' },
        { key: 'baseline', label: 'Baseline',     color: 'rgba(255,255,255,0.25)' },
      ].map(item => {
        const p = payload.find(x => x.dataKey === item.key)
        if (!p) return null
        return (
          <div key={item.key} style={{ display: 'flex', justifyContent: 'space-between', gap: 20, marginBottom: 3 }}>
            <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)' }}>{item.label}</span>
            <span style={{ fontSize: 12, fontFamily: 'monospace', color: item.color, fontWeight: 600 }}>{Number(p.value).toFixed(2)}</span>
          </div>
        )
      })}
    </div>
  )
}

export default function ForecastChart({ data = [], compact = false }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <div style={{ padding: compact ? '16px 20px 10px' : '20px 24px 12px', flexShrink: 0 }}>
        <p className="label">7-Day Forecast</p>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 4 }}>
          <p style={{ color: '#fff', fontWeight: 600, fontSize: compact ? 15 : 17, letterSpacing: '-0.02em' }}>
            Risk Score Projection
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#ef4444' }}>
            </div>
            <span style={{ fontSize: 11, color: '#ef4444', fontWeight: 600, letterSpacing: '0.04em' }}>APR 15 PEAK</span>
          </div>
        </div>
      </div>

      {/* Chart */}
      <div style={{ flex: 1, paddingBottom: compact ? 12 : 20, paddingRight: compact ? 16 : 24, minHeight: compact ? 160 : 220 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="highGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%"   stopColor="#f97316" stopOpacity={0.18} />
                <stop offset="100%" stopColor="#f97316" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="likelyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%"   stopColor="#f97316" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#f97316" stopOpacity={0.05} />
              </linearGradient>
              <linearGradient id="lowGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%"   stopColor="#f97316" stopOpacity={0.10} />
                <stop offset="100%" stopColor="#f97316" stopOpacity={0.01} />
              </linearGradient>
            </defs>

            <CartesianGrid
              strokeDasharray="4 4"
              stroke="rgba(255,255,255,0.04)"
              vertical={false}
            />
            <XAxis
              dataKey="date"
              tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 11, fontFamily: 'Inter' }}
              axisLine={false}
              tickLine={false}
              dy={6}
            />
            <YAxis
              domain={[0, 1]}
              tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10, fontFamily: 'monospace' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={v => v.toFixed(1)}
              ticks={[0, 0.25, 0.5, 0.75, 1.0]}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ stroke: 'rgba(255,255,255,0.08)', strokeWidth: 1 }} />

            {/* Risk threshold line */}
            <ReferenceLine
              y={0.65}
              stroke="rgba(239,68,68,0.25)"
              strokeDasharray="3 3"
              label={{ value: 'HIGH', position: 'right', fill: 'rgba(239,68,68,0.5)', fontSize: 9, fontWeight: 600 }}
            />

            {/* High band (lightest) */}
            <Area type="monotone" dataKey="high"   fill="url(#highGrad)"   stroke="rgba(249,115,22,0.25)" strokeWidth={0} dot={false} activeDot={false} />
            {/* Likely band (medium) */}
            <Area type="monotone" dataKey="likely" fill="url(#likelyGrad)" stroke="#f97316"               strokeWidth={2} dot={<PeakDot />} activeDot={false} />
            {/* Low band (darkest fill) */}
            <Area type="monotone" dataKey="low"    fill="url(#lowGrad)"    stroke="rgba(249,115,22,0.15)" strokeWidth={0} dot={false} activeDot={false} />
            {/* Historical baseline */}
            <Line  type="monotone" dataKey="baseline" stroke="rgba(255,255,255,0.15)" strokeWidth={1} strokeDasharray="4 3" dot={false} activeDot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
