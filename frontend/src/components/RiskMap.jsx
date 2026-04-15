import { useEffect, useRef, useState, useCallback } from 'react'
import { MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import api, { normalizeMapZone } from '../api/client'

// ── Mock data ────────────────────────────────────────────────────────────────
const MOCK_ZONES = [
  { lat:34.3, lon:-118.4, risk_score:0.52, risk_label:'High',     loan_count:14, exposure:22000000 },
  { lat:34.2, lon:-118.2, risk_score:0.48, risk_label:'Moderate', loan_count:11, exposure:18000000 },
  { lat:34.1, lon:-118.3, risk_score:0.31, risk_label:'Low',      loan_count:8,  exposure:12000000 },
  { lat:34.4, lon:-118.5, risk_score:0.55, risk_label:'High',     loan_count:16, exposure:25000000 },
  { lat:33.9, lon:-118.1, risk_score:0.28, risk_label:'Low',      loan_count:6,  exposure:9000000  },
  { lat:34.0, lon:-118.4, risk_score:0.44, risk_label:'Moderate', loan_count:10, exposure:16000000 },
  { lat:34.3, lon:-118.0, risk_score:0.51, risk_label:'High',     loan_count:13, exposure:21000000 },
  { lat:34.2, lon:-117.9, risk_score:0.39, risk_label:'Moderate', loan_count:9,  exposure:14000000 },
  { lat:34.1, lon:-118.0, risk_score:0.33, risk_label:'Low',      loan_count:7,  exposure:11000000 },
  { lat:34.5, lon:-118.3, risk_score:0.58, risk_label:'High',     loan_count:17, exposure:28000000 },
  { lat:33.8, lon:-118.2, risk_score:0.25, risk_label:'Low',      loan_count:5,  exposure:8000000  },
  { lat:34.0, lon:-118.0, risk_score:0.46, risk_label:'Moderate', loan_count:12, exposure:19000000 },
  { lat:34.4, lon:-118.2, risk_score:0.53, risk_label:'High',     loan_count:15, exposure:24000000 },
  { lat:34.2, lon:-118.5, risk_score:0.37, risk_label:'Low',      loan_count:8,  exposure:13000000 },
  { lat:34.3, lon:-117.8, risk_score:0.49, risk_label:'Moderate', loan_count:11, exposure:17000000 },
  { lat:34.1, lon:-117.9, risk_score:0.42, risk_label:'Moderate', loan_count:10, exposure:16000000 },
  { lat:33.9, lon:-118.3, risk_score:0.29, risk_label:'Low',      loan_count:6,  exposure:10000000 },
  { lat:34.5, lon:-118.1, risk_score:0.56, risk_label:'High',     loan_count:16, exposure:26000000 },
  { lat:34.0, lon:-118.5, risk_score:0.35, risk_label:'Low',      loan_count:7,  exposure:11000000 },
  { lat:34.4, lon:-117.9, risk_score:0.47, risk_label:'Moderate', loan_count:12, exposure:18000000 },
]

// ── Inject CSS animations once ────────────────────────────────────────────────
function injectPulseCSS() {
  if (document.getElementById('el-pulse-css')) return
  const s = document.createElement('style')
  s.id = 'el-pulse-css'
  s.textContent = `
    @keyframes elPulseHigh {
      0%   { transform: scale(1);   opacity: 0.8; }
      100% { transform: scale(1.8); opacity: 0;   }
    }
    @keyframes elPulseMid {
      0%   { transform: scale(1);   opacity: 0.6; }
      100% { transform: scale(1.3); opacity: 0;   }
    }
    .el-marker-wrap { position: relative; }
    .el-ring-outer {
      position: absolute;
      border-radius: 50%;
      animation: elPulseHigh 2s ease-out infinite;
      pointer-events: none;
    }
    .el-ring-middle {
      position: absolute;
      border-radius: 50%;
      animation: elPulseHigh 2s ease-out 0.5s infinite;
      pointer-events: none;
    }
    .el-ring-gentle {
      position: absolute;
      border-radius: 50%;
      animation: elPulseMid 3s ease-out infinite;
      pointer-events: none;
    }
    .el-core {
      position: absolute;
      border-radius: 50%;
      transform: translate(-50%, -50%);
    }
    /* Leaflet popup terminal style */
    .el-popup .leaflet-popup-content-wrapper {
      background: #0a0a0a !important;
      border: 1px solid #f97316 !important;
      border-radius: 8px !important;
      box-shadow: 0 0 24px rgba(249,115,22,0.15), 0 8px 32px rgba(0,0,0,0.8) !important;
      padding: 0 !important;
    }
    .el-popup .leaflet-popup-content {
      margin: 0 !important;
      font-family: 'JetBrains Mono', ui-monospace, monospace !important;
      font-size: 12px !important;
      line-height: 1.6 !important;
      color: #fff !important;
    }
    .el-popup .leaflet-popup-tip-container { display: none !important; }
    .el-popup .leaflet-popup-close-button {
      color: rgba(255,255,255,0.3) !important;
      font-size: 16px !important;
      top: 6px !important;
      right: 8px !important;
    }
    .el-popup .leaflet-popup-close-button:hover { color: #f97316 !important; }
  `
  document.head.appendChild(s)
}

// ── divIcon builder ───────────────────────────────────────────────────────────
function buildIcon(zone) {
  const s = zone.risk_score
  let html = ''

  if (s > 0.45) {
    // HIGH: outer ring 28px + middle ring 18px + core 8px
    html = `
      <div class="el-marker-wrap" style="width:56px;height:56px;">
        <div class="el-ring-outer"  style="width:56px;height:56px;top:0;left:0;background:rgba(239,68,68,0.15);"></div>
        <div class="el-ring-middle" style="width:36px;height:36px;top:10px;left:10px;background:rgba(239,68,68,0.3);"></div>
        <div class="el-core" style="width:16px;height:16px;top:50%;left:50%;background:#ef4444;opacity:0.9;box-shadow:0 0 8px rgba(239,68,68,0.6);"></div>
      </div>`
  } else if (s >= 0.3) {
    // MODERATE: gentle ring 28px + core 12px
    html = `
      <div class="el-marker-wrap" style="width:40px;height:40px;">
        <div class="el-ring-gentle" style="width:40px;height:40px;top:0;left:0;background:rgba(249,115,22,0.25);"></div>
        <div class="el-core" style="width:12px;height:12px;top:50%;left:50%;background:#f97316;opacity:0.85;box-shadow:0 0 6px rgba(249,115,22,0.5);"></div>
      </div>`
  } else {
    // LOW: static core only
    html = `
      <div class="el-marker-wrap" style="width:12px;height:12px;">
        <div class="el-core" style="width:12px;height:12px;top:50%;left:50%;background:#22c55e;opacity:0.7;box-shadow:0 0 5px rgba(34,197,94,0.4);"></div>
      </div>`
  }

  const size = s > 0.45 ? 56 : s >= 0.3 ? 40 : 12
  return L.divIcon({ html, className: '', iconSize: [size, size], iconAnchor: [size / 2, size / 2] })
}

// ── Popup HTML ────────────────────────────────────────────────────────────────
function buildPopupHTML(z) {
  const lat  = z.lat.toFixed(1)
  const lon  = Math.abs(z.lon).toFixed(1)
  const exp  = `$${(z.exposure / 1e6).toFixed(1)}M`
  const col  = z.risk_score > 0.45 ? '#ef4444' : z.risk_score >= 0.3 ? '#f97316' : '#22c55e'
  const statusLabel = z.risk_score > 0.45 ? 'AT RISK — Review required'
                    : z.risk_score >= 0.3  ? 'ELEVATED — Monitor closely'
                    : 'STABLE — No action needed'

  return `
    <div style="padding:14px 16px;min-width:220px;">
      <div style="color:rgba(255,255,255,0.5);margin-bottom:8px;font-size:11px;">
        ZONE &nbsp;<span style="color:#fff;font-weight:600;">${lat}°N &nbsp;${lon}°W</span>
      </div>
      <div style="border-top:1px solid #1e1e1e;margin-bottom:8px;"></div>
      <div style="display:flex;flex-direction:column;gap:4px;">
        <div style="display:flex;justify-content:space-between;gap:24px;">
          <span style="color:#f97316;">RISK SCORE</span>
          <span style="color:${col};font-weight:700;">${z.risk_score.toFixed(2)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;gap:24px;">
          <span style="color:#f97316;">LEVEL</span>
          <span style="color:${col};font-weight:700;">${z.risk_label.toUpperCase()}</span>
        </div>
        <div style="display:flex;justify-content:space-between;gap:24px;">
          <span style="color:#f97316;">LOANS</span>
          <span style="color:#fff;">${z.loan_count}</span>
        </div>
        <div style="display:flex;justify-content:space-between;gap:24px;">
          <span style="color:#f97316;">EXPOSURE</span>
          <span style="color:#fff;">${exp}</span>
        </div>
      </div>
      <div style="border-top:1px solid #1e1e1e;margin-top:8px;padding-top:8px;">
        <span style="color:${col};">● </span>
        <span style="color:rgba(255,255,255,0.6);font-size:11px;">${statusLabel}</span>
      </div>
    </div>`
}

// ── Zone markers (inside MapContainer) ───────────────────────────────────────
function ZoneMarkers({ zones }) {
  const map = useMap()
  const markersRef = useRef([])

  useEffect(() => {
    markersRef.current.forEach(m => map.removeLayer(m))
    markersRef.current = []

    zones.forEach(z => {
      const marker = L.marker([z.lat, z.lon], { icon: buildIcon(z) })
      marker.bindPopup(buildPopupHTML(z), {
        className:       'el-popup',
        closeButton:     true,
        autoPan:         true,
        maxWidth:        280,
        offset:          L.point(0, -10),
      })
      marker.addTo(map)
      markersRef.current.push(marker)
    })

    return () => markersRef.current.forEach(m => map.removeLayer(m))
  }, [map, zones])

  return null
}

// ── Wind particle canvas ──────────────────────────────────────────────────────
function WindParticles() {
  const map = useMap()

  useEffect(() => {
    const container = map.getContainer()
    const canvas    = document.createElement('canvas')
    canvas.style.cssText = [
      'position:absolute', 'inset:0', 'width:100%', 'height:100%',
      'pointer-events:none', 'z-index:450',
    ].join(';')
    container.appendChild(canvas)

    const PARTICLE_COUNT = 150
    let particles = []
    let rafId     = null
    let w = 0, h = 0

    function spawn(p) {
      p.x     = Math.random() * w
      p.y     = Math.random() * h
      p.speed = 0.8 + Math.random() * 0.8
      p.trail = []
    }

    function resize() {
      w = container.offsetWidth
      h = container.offsetHeight
      canvas.width  = w
      canvas.height = h
      particles = Array.from({ length: PARTICLE_COUNT }, () => {
        const p = {}
        spawn(p)
        return p
      })
    }

    function draw() {
      const ctx = canvas.getContext('2d')
      ctx.clearRect(0, 0, w, h)

      for (const p of particles) {
        // draw trail
        for (let i = 0; i < p.trail.length; i++) {
          const alpha = ((i + 1) / p.trail.length) * 0.2
          ctx.fillStyle = `rgba(249,115,22,${alpha.toFixed(3)})`
          ctx.beginPath()
          ctx.arc(p.trail[i][0], p.trail[i][1], 1, 0, Math.PI * 2)
          ctx.fill()
        }

        // draw head
        ctx.fillStyle = 'rgba(249,115,22,0.25)'
        ctx.beginPath()
        ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2)
        ctx.fill()

        // update trail (max 6 points)
        p.trail.push([p.x, p.y])
        if (p.trail.length > 6) p.trail.shift()

        // move left (Santa Ana = east→west)
        p.x -= p.speed

        // wrap: when exits left, respawn on right
        if (p.x < -10) {
          p.x     = w + 10
          p.y     = Math.random() * h
          p.trail = []
        }
      }

      rafId = requestAnimationFrame(draw)
    }

    resize()
    rafId = requestAnimationFrame(draw)

    const ro = new ResizeObserver(resize)
    ro.observe(container)

    return () => {
      cancelAnimationFrame(rafId)
      ro.disconnect()
      canvas.remove()
    }
  }, [map])

  return null
}

// ── Scanning line effect ──────────────────────────────────────────────────────
function ScanningLine({ containerRef }) {
  const [top, setTop]         = useState(-4)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    let interval = null

    function runScan() {
      if (!containerRef.current) return
      const h = containerRef.current.offsetHeight
      setTop(-4)
      setVisible(true)

      let start  = null
      let animId = null
      const DURATION = 3000

      function step(ts) {
        if (!start) start = ts
        const pct = Math.min((ts - start) / DURATION, 1)
        setTop(pct * (h + 4))
        if (pct < 1) animId = requestAnimationFrame(step)
        else setVisible(false)
      }
      animId = requestAnimationFrame(step)
      return () => cancelAnimationFrame(animId)
    }

    // fire immediately, then every 10 s
    const cleanup = runScan()
    interval = setInterval(runScan, 10000)

    return () => {
      clearInterval(interval)
      cleanup?.()
    }
  }, [containerRef])

  if (!visible) return null

  return (
    <div style={{
      position:         'absolute',
      left:             0,
      right:            0,
      top:              top,
      height:           2,
      background:       'rgba(249,115,22,0.08)',
      boxShadow:        '0 0 12px 4px rgba(249,115,22,0.05)',
      pointerEvents:    'none',
      zIndex:           500,
      transition:       'none',
    }} />
  )
}

// ── Weather conditions overlay ────────────────────────────────────────────────
function ConditionsPanel({ conditions }) {
  const rows = [
    { label: 'WIND SPEED',  value: `${conditions.wind} km/h`   },
    { label: 'HUMIDITY',    value: `${conditions.humidity}%`    },
    { label: 'TEMPERATURE', value: `${conditions.temp}°C`       },
    { label: 'PRECIP 7D',   value: `${conditions.precip}mm`     },
  ]
  return (
    <div style={{
      position:       'absolute',
      bottom:         20,
      left:           16,
      zIndex:         600,
      background:     'rgba(8,8,8,0.85)',
      border:         '1px solid #1a1a1a',
      borderRadius:   10,
      padding:        '12px 16px',
      fontFamily:     "'JetBrains Mono', ui-monospace, monospace",
      backdropFilter: 'blur(8px)',
      minWidth:       190,
    }}>
      {rows.map(r => (
        <div key={r.label} style={{ display:'flex', justifyContent:'space-between', gap:20, marginBottom:5, alignItems:'baseline' }}>
          <span style={{ fontSize:10, color:'#f97316', letterSpacing:'0.06em', fontWeight:600 }}>{r.label}</span>
          <span style={{ fontSize:12, color:'#fff', fontWeight:500 }}>{r.value}</span>
        </div>
      ))}
    </div>
  )
}

// ── Top-right legend ──────────────────────────────────────────────────────────
function RiskLegend({ zoneCount }) {
  return (
    <div style={{
      position:       'absolute',
      top:            12,
      right:          12,
      zIndex:         600,
      background:     'rgba(8,8,8,0.85)',
      border:         '1px solid #1a1a1a',
      borderRadius:   8,
      padding:        '10px 14px',
      backdropFilter: 'blur(8px)',
      display:        'flex',
      flexDirection:  'column',
      gap:            8,
    }}>
      <div style={{ display:'flex', gap:14, alignItems:'center' }}>
        {[
          { dot:'#ef4444', label:'High'     },
          { dot:'#f97316', label:'Moderate' },
          { dot:'#22c55e', label:'Low'      },
        ].map(({ dot, label }) => (
          <div key={label} style={{ display:'flex', alignItems:'center', gap:5 }}>
            <div style={{ width:7, height:7, borderRadius:'50%', background:dot }} />
            <span style={{ fontSize:11, color:'rgba(255,255,255,0.5)', fontWeight:500 }}>{label}</span>
          </div>
        ))}
      </div>
      <p style={{ fontSize:10, color:'rgba(255,255,255,0.2)', letterSpacing:'0.04em', margin:0 }}>
        {zoneCount} zones monitored
      </p>
    </div>
  )
}

// ── Map header (inside flex column, outside MapContainer) ────────────────────
function MapHeader({ zoneCount }) {
  return (
    <div style={{ padding:'20px 24px 14px', flexShrink:0, display:'flex', justifyContent:'space-between', alignItems:'flex-end' }}>
      <div>
        <p style={{ fontSize:11, fontWeight:500, letterSpacing:'0.08em', textTransform:'uppercase', color:'rgba(255,255,255,0.35)', marginBottom:4 }}>
          Weather Intelligence Map
        </p>
        <p style={{ fontSize:17, fontWeight:600, letterSpacing:'-0.02em', color:'#fff', margin:0 }}>
          LA County — Live Risk Overlay
        </p>
      </div>
      <div style={{ display:'flex', alignItems:'center', gap:6 }}>
        <div style={{ width:6, height:6, borderRadius:'50%', background:'#f97316', animation:'elPulseHigh 2s ease-out infinite' }} />
        <span style={{ fontSize:11, color:'rgba(255,255,255,0.35)' }}>Live</span>
      </div>
    </div>
  )
}

// ── Custom zoom buttons ───────────────────────────────────────────────────────
function ZoomButtons() {
  const map = useMap()
  return (
    <div style={{
      position:'absolute', right:12, bottom:80, zIndex:600,
      display:'flex', flexDirection:'column', gap:2,
    }}>
      {[{ label:'+', fn: () => map.zoomIn()  },
        { label:'−', fn: () => map.zoomOut() }].map(({ label, fn }, i) => (
        <button
          key={label}
          onClick={fn}
          style={{
            width:36, height:36,
            background:'rgba(8,8,8,0.9)',
            border:'1px solid #1a1a1a',
            borderRadius: i === 0 ? '6px 6px 0 0' : '0 0 6px 6px',
            color:'rgba(255,255,255,0.5)',
            fontSize:18, lineHeight:1,
            cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center',
            transition:'color 0.15s, background 0.15s',
          }}
          onMouseEnter={e => { e.currentTarget.style.color='#f97316'; e.currentTarget.style.background='#111' }}
          onMouseLeave={e => { e.currentTarget.style.color='rgba(255,255,255,0.5)'; e.currentTarget.style.background='rgba(8,8,8,0.9)' }}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

// ── Main export ───────────────────────────────────────────────────────────────
export default function RiskMap({ compact = false }) {
  const [zones,      setZones]      = useState([])
  const [conditions, setConditions] = useState({ wind:25.5, humidity:31, temp:22.7, precip:0.2 })
  const mapWrapRef = useRef(null)

  useEffect(() => {
    injectPulseCSS()
  }, [])

  useEffect(() => {
    api.getMapData()
      .then(r => {
        const d = r.data
        if (Array.isArray(d)) setZones(d.map(normalizeMapZone))
        else setZones(d?.zones ?? MOCK_ZONES)
      })
      .catch(() => setZones(MOCK_ZONES))

    api.getForecast()
      .then(r => {
        const d = Array.isArray(r.data) ? r.data : []
        if (d[0]?.wind != null) setConditions({ wind:d[0].wind, humidity:d[0].humidity??31, temp:d[0].temp??22.7, precip:d[0].precip??0.2 })
      })
      .catch(() => {})
  }, [])

  return (
    <div style={{ display:'flex', flexDirection:'column', height:'100%' }}>
      <MapHeader zoneCount={zones.length || MOCK_ZONES.length} />

      {/* Map wrapper — position:relative so overlays anchor here */}
      <div ref={mapWrapRef} style={{ flex:1, position:'relative', minHeight: compact ? 280 : 380 }}>

        {/* Scanning line */}
        <ScanningLine containerRef={mapWrapRef} />

        {/* Overlays */}
        <RiskLegend   zoneCount={zones.length || MOCK_ZONES.length} />
        <ConditionsPanel conditions={conditions} />

        {/* Leaflet map fills wrapper */}
        <MapContainer
          center={[34.05, -118.25]}
          zoom={compact ? 8 : 9}
          style={{ height:'100%', width:'100%', background:'#080808' }}
          zoomControl={false}
          attributionControl={false}
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            attribution="&copy; CartoDB"
            subdomains="abcd"
            maxZoom={19}
          />
          <ZoomButtons />
          <ZoneMarkers zones={zones.length ? zones : MOCK_ZONES} />
          <WindParticles />
        </MapContainer>
      </div>
    </div>
  )
}
