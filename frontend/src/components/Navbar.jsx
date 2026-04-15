import { useState, useEffect, useCallback } from 'react'
import { Link, useLocation } from 'react-router-dom'

const NAV_LINKS = [
  { label: 'Risk Map',    id: 'risk-map'    },
  { label: 'Forecast',    id: 'forecast'    },
  { label: 'Portfolio',   id: 'portfolio'   },
  { label: 'AI Briefing', id: 'ai-briefing' },
  { label: 'Scenarios',   id: 'scenarios'   },
]

function scrollTo(id) {
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export default function Navbar() {
  const [scrolled,   setScrolled]   = useState(false)
  const [activeId,   setActiveId]   = useState(null)
  const location = useLocation()
  const isLanding = location.pathname === '/'

  // ── Scroll listener: darken navbar + track active section ────────────────
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 80)

      if (!isLanding) return

      // Find which section is currently in view
      let current = null
      for (const { id } of NAV_LINKS) {
        const el = document.getElementById(id)
        if (!el) continue
        const rect = el.getBoundingClientRect()
        if (rect.top <= 100) current = id
      }
      setActiveId(current)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [isLanding])

  const solid = scrolled || !isLanding

  return (
    <header style={{
      position:       'fixed',
      top:            0, left: 0, right: 0,
      zIndex:         100,
      height:         56,
      display:        'flex',
      alignItems:     'center',
      justifyContent: 'space-between',
      padding:        '0 32px',
      background:     solid ? 'rgba(8,8,8,0.96)' : 'transparent',
      borderBottom:   solid ? '1px solid #1a1a1a' : '1px solid transparent',
      backdropFilter: solid ? 'blur(12px)' : 'none',
      transition:     'background 0.3s ease, border-color 0.3s ease, backdrop-filter 0.3s ease',
    }}>

      {/* Wordmark */}
      <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 5 }}>
        <svg
          width="14" height="18" viewBox="0 0 14 18" fill="none"
          style={{ animation: 'flame-float 2.5s ease-in-out infinite', flexShrink: 0 }}
        >
          <style>{`@keyframes flame-float{0%,100%{transform:translateY(0px) scaleY(1)}50%{transform:translateY(-2px) scaleY(1.05)}}`}</style>
          <path d="M7 0C7 0 13 5 13 10.5C13 14 10.5 17 7 18C3.5 17 1 14 1 10.5C1 5 7 0 7 0Z" fill="#f97316"/>
          <path d="M7 5C7 5 10 8 10 11.5C10 13.5 8.8 15 7 15.5C5.2 15 4 13.5 4 11.5C4 8 7 5 7 5Z" fill="#fbbf24"/>
        </svg>
        <span style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.5px', lineHeight: 1 }}>
          <span style={{ color: '#fff' }}>Ember</span><span style={{ color: '#f97316' }}>Lens</span>
        </span>
      </Link>

      {/* Nav links */}
      <nav style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        {NAV_LINKS.map(({ label, id }) => {
          const isActive = activeId === id
          return isLanding ? (
            <button
              key={id}
              onClick={() => scrollTo(id)}
              style={{
                background:    'none',
                border:        'none',
                color:         isActive ? '#f97316' : 'rgba(255,255,255,0.45)',
                fontSize:      13,
                fontWeight:    isActive ? 600 : 450,
                letterSpacing: '-0.01em',
                padding:       '6px 12px',
                borderRadius:  6,
                cursor:        'pointer',
                transition:    'color 0.15s',
              }}
              onMouseEnter={e => { if (!isActive) e.currentTarget.style.color = '#fff' }}
              onMouseLeave={e => { if (!isActive) e.currentTarget.style.color = 'rgba(255,255,255,0.45)' }}
            >
              {label}
            </button>
          ) : (
            <Link
              key={id}
              to={`/dashboard`}
              style={{
                color:         'rgba(255,255,255,0.45)',
                fontSize:      13,
                fontWeight:    450,
                letterSpacing: '-0.01em',
                padding:       '6px 12px',
                textDecoration:'none',
                borderRadius:  6,
                transition:    'color 0.15s',
              }}
              onMouseEnter={e => e.currentTarget.style.color = '#fff'}
              onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.45)'}
            >
              {label}
            </Link>
          )
        })}

        <Link to="/dashboard" style={{
          display:       'inline-flex',
          alignItems:    'center',
          gap:           7,
          background:    '#f97316',
          color:         '#fff',
          fontSize:      13,
          fontWeight:    600,
          padding:       '7px 14px',
          borderRadius:  8,
          textDecoration:'none',
          marginLeft:    8,
          transition:    'background 0.15s',
          letterSpacing: '-0.01em',
        }}
          onMouseEnter={e => e.currentTarget.style.background = '#ea6c0a'}
          onMouseLeave={e => e.currentTarget.style.background = '#f97316'}
        >
          Live Dashboard
        </Link>
      </nav>
    </header>
  )
}
