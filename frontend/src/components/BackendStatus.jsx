import { useBackendStatus } from '../hooks/useAPI'

export default function BackendStatus() {
  const { isLive } = useBackendStatus()

  // While probing (isLive === null) show nothing
  if (isLive === null) return null

  return (
    <div
      style={{
        position:       'fixed',
        bottom:         16,
        right:          16,
        zIndex:         9999,
        display:        'flex',
        alignItems:     'center',
        gap:            7,
        background:     'rgba(8,8,8,0.88)',
        border:         '1px solid #1a1a1a',
        borderRadius:   999,
        padding:        '5px 12px 5px 9px',
        backdropFilter: 'blur(8px)',
        pointerEvents:  'none',
      }}
    >
      <div style={{
        width:      6,
        height:     6,
        borderRadius: '50%',
        background:   isLive ? '#22c55e' : '#555',
        flexShrink:   0,
      }} />
      <span style={{
        fontSize:   11,
        color:      isLive ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.25)',
        fontFamily: "'JetBrains Mono', ui-monospace, monospace",
        whiteSpace: 'nowrap',
      }}>
        {isLive ? 'Connected to live backend' : 'Demo mode — connect backend to go live'}
      </span>
    </div>
  )
}
