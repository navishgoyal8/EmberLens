import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import BentoGrid from '../components/BentoGrid'
import AIBriefing from '../components/AIBriefing'
import PortfolioTable from '../components/PortfolioTable'
import ScenarioExplorer from '../components/ScenarioExplorer'

const HERO_IMG = 'https://images.unsplash.com/photo-1634009653379-a97409ee15de?q=80&w=2070&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D'
const OVERLAY  = 'linear-gradient(to bottom, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.3) 40%, rgba(0,0,0,0.9) 85%, #080808 100%)'

const STATS = [
  { value: '$305.7M', label: 'at risk'      },
  { value: '471',     label: 'loans'         },
  { value: '7-day',   label: 'forecast'      },
  { value: '143',     label: 'grid zones'    },
]

// Staggered fade-up using React state + CSS transition (works in all browsers)
function HeroText({ children, delay = 0, style = {} }) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), delay)
    return () => clearTimeout(t)
  }, [delay])

  return (
    <div style={{
      opacity:    visible ? 1 : 0,
      transform:  visible ? 'translateY(0)' : 'translateY(18px)',
      transition: 'opacity 0.65s ease, transform 0.65s ease',
      ...style,
    }}>
      {children}
    </div>
  )
}

export default function Landing() {
  return (
    <div style={{ background: '#080808', minHeight: '100vh' }}>
      <Navbar />

      {/* ── HERO ── */}
      <section style={{
        position:   'relative',
        height:     '100vh',
        minHeight:  680,
        display:    'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        overflow:   'hidden',
      }}>
        {/* Background image */}
        <div style={{
          position:           'absolute',
          inset:              0,
          backgroundImage:    `url(${HERO_IMG})`,
          backgroundSize:     'cover',
          backgroundPosition: 'center 30%',
          backgroundRepeat:   'no-repeat',
          zIndex:             0,
        }} />
        {/* Gradient overlay */}
        <div style={{
          position:   'absolute',
          inset:      0,
          background: OVERLAY,
          zIndex:     1,
        }} />

        {/* Hero content */}
        <div style={{
          position:  'relative',
          zIndex:    2,
          textAlign: 'center',
          padding:   '0 24px',
          maxWidth:  760,
          width:     '100%',
          display:   'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap:        0,
        }}>
          {/* Badge */}
          <HeroText delay={0}>
            <div style={{
              display:      'inline-flex',
              alignItems:   'center',
              gap:          8,
              border:       '1px solid rgba(249,115,22,0.35)',
              borderRadius: 999,
              padding:      '5px 14px',
              marginBottom: 28,
            }}>
              <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#f97316' }} />
              <span style={{ fontSize: 11, color: '#f97316', fontWeight: 500, letterSpacing: '0.04em' }}>
                AI Predictive Forecasting 
              </span>
            </div>
          </HeroText>

          {/* Hero wordmark */}
          <HeroText delay={80}>
            <div style={{ textAlign: 'center', marginBottom: 0 }}>
              <h1 style={{
                fontSize:      64,
                fontWeight:    800,
                letterSpacing: '-3px',
                lineHeight:    1.0,
                margin:        0,
              }}>
                <span style={{ color: '#ffffff' }}>Ember</span><span style={{ color: '#f97316' }}>Lens</span>
              </h1>
              {/* Orange underline */}
              <div style={{
                width:      60,
                height:     1,
                background: '#f97316',
                margin:     '12px auto 0',
                opacity:    0.6,
              }} />
            </div>
          </HeroText>

          {/* Tagline */}
          <HeroText delay={300}>
            <p style={{
              fontSize:      18,
              fontWeight:    400,
              fontStyle:     'italic',
              color:         'rgba(255,255,255,0.55)',
              letterSpacing: '0.04em',
              marginTop:     8,
              marginBottom:  20,
            }}>
              See Risk Before It Spreads.
            </p>
          </HeroText>

          {/* Subheading */}
          <HeroText delay={400}>
  <p
    className="text-lg md:text-xl italic font-light text-white/70 
    max-w-xl mx-auto leading-relaxed tracking-wide text-center 
    drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)]"
    style={{
      marginTop: 14,
      marginBottom: 26,
    }}
  >
    Advanced wildfire risk insights for smarter, faster decisions
  </p>
</HeroText>

          {/* CTAs */}
          <HeroText delay={500} style={{ display: 'flex', justifyContent: 'center' }}>
            <div style={{ display: 'flex', gap: 12, marginBottom: 52, flexWrap: 'wrap', justifyContent: 'center' }}>
              <Link to="/dashboard" className="btn-primary" style={{ fontSize: 14, padding: '11px 22px' }}>
                Open Dashboard
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M5 12h14M12 5l7 7-7 7"/>
                </svg>
              </Link>
              <a href="#bento" className="btn-ghost" style={{ fontSize: 14, padding: '11px 22px' }}>
                How it works
              </a>
            </div>
          </HeroText>

          {/* Stats strip */}
          <HeroText delay={620}>
            <div style={{
              display:    'flex',
              alignItems: 'center',
              gap:        0,
            }}>
              {STATS.map((s, i) => (
                <div key={s.label} style={{ display: 'flex', alignItems: 'stretch' }}>
                  <div style={{ textAlign: 'center', padding: '0 28px' }}>
                    <p style={{
                      fontSize:      11,
                      fontWeight:    500,
                      color:         'rgba(255,255,255,0.35)',
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      marginBottom:  5,
                    }}>
                      {s.label}
                    </p>
                    <p style={{
                      fontSize:           22,
                      fontWeight:         700,
                      color:              '#fff',
                      letterSpacing:      '-0.03em',
                      fontVariantNumeric: 'tabular-nums',
                    }}>
                      {s.value}
                    </p>
                  </div>
                  {i < STATS.length - 1 && (
                    <div style={{ width: 1, background: 'rgba(255,255,255,0.12)', alignSelf: 'stretch', flexShrink: 0 }} />
                  )}
                </div>
              ))}
            </div>
          </HeroText>
        </div>

        {/* Scroll cue */}
        <div style={{
          position:  'absolute',
          bottom:    32,
          left:      '50%',
          transform: 'translateX(-50%)',
          zIndex:    2,
          display:   'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap:       8,
          opacity:   0,
          animation: 'fadeUp 0.6s ease 900ms both',
        }}>
          <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.25)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Scroll</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="2">
            <path d="M12 5v14M5 12l7 7 7-7"/>
          </svg>
        </div>
      </section>

      {/* ── BENTO SECTION (contains risk-map + forecast) ── */}
      <div id="bento" style={{ scrollMarginTop: 56 }}>
        {/* Anchor IDs for nav smooth-scroll */}
        <div id="risk-map"  style={{ scrollMarginTop: 56, position: 'relative', top: -56 }} />
        <div id="forecast"  style={{ scrollMarginTop: 56, position: 'relative', top: -56 }} />
        <BentoGrid />
      </div>

      {/* ── PORTFOLIO ── */}
      <section id="portfolio" style={{ maxWidth: 1440, margin: '0 auto', padding: '0 48px 80px', scrollMarginTop: 56 }}>
        <SectionHeader
          label="Portfolio"
          title="Loan Exposure Overview"
          sub="All active loans with wildfire risk scoring. Click column headers to sort."
        />
        <div className="bento-card" style={{ overflow: 'hidden' }}>
          <PortfolioTable />
        </div>
      </section>

      {/* ── AI BRIEFING ── */}
      <section id="ai-briefing" style={{ maxWidth: 1440, margin: '0 auto', padding: '0 48px 80px', scrollMarginTop: 56 }}>
        <SectionHeader
          label="Intelligence"
          title="Daily Risk Memorandum"
          sub="Machine-generated analysis from Gemini, updated every 6 hours."
        />
        <div className="bento-card">
          <AIBriefing />
        </div>
      </section>

      {/* ── SCENARIO EXPLORER ── */}
      <section id="scenarios" style={{ maxWidth: 1440, margin: '0 auto', padding: '0 48px 96px', scrollMarginTop: 56 }}>
        <SectionHeader
          label="Scenarios"
          title="What-If Analysis"
          sub="Adjust weather parameters to model alternative risk trajectories."
        />
        <div className="bento-card">
          <ScenarioExplorer />
        </div>
      </section>

      {/* Footer */}
      <footer style={{
        borderTop:   '1px solid #1a1a1a',
        padding:     '24px 48px',
        display:     'flex',
        alignItems:  'center',
        justifyContent: 'space-between',
      }}>
        <span style={{ fontSize: 13, fontWeight: 600, letterSpacing: '-0.4px', color: 'rgba(255,255,255,0.4)' }}>
          EmberLens
        </span>
        <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.2)' }}>
         Data refreshed every 6 hours
        </span>
      </footer>
    </div>
  )
}

function SectionHeader({ label, title, sub }) {
  const { ref, style } = useFadeUpOnce()
  return (
    <div ref={ref} style={{ ...style, marginBottom: 24 }}>
      <p className="label" style={{ marginBottom: 8 }}>{label}</p>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 24 }}>
        <h2 style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.03em', color: '#fff', margin: 0 }}>{title}</h2>
        <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.35)', maxWidth: 400, textAlign: 'right', flexShrink: 0 }}>{sub}</p>
      </div>
    </div>
  )
}

function useFadeUpOnce() {
  const ref = useRef(null)
  const [v, setV] = useState(false)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setV(true); obs.disconnect() } },
      { threshold: 0.1 }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  return { ref, style: { opacity: v ? 1 : 0, transform: v ? 'none' : 'translateY(16px)', transition: 'opacity 0.5s ease, transform 0.5s ease' } }
}
