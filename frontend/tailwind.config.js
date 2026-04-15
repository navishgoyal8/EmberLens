/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg:        '#080808',
        surface:   '#0d0d0d',
        border:    '#1a1a1a',
        'border-hover': '#2a2a2a',
        accent:    '#f97316',
        'accent-dim': 'rgba(249,115,22,0.12)',
        'risk-high':   '#ef4444',
        'risk-mod':    '#f97316',
        'risk-low':    '#22c55e',
        'text-muted':  'rgba(255,255,255,0.4)',
        'text-hint':   'rgba(255,255,255,0.2)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      letterSpacing: {
        tight2: '-0.03em',
      },
      fontSize: {
        '10xl': ['9rem', { lineHeight: '1' }],
      },
      animation: {
        'fade-up':   'fadeUp 0.6s ease both',
        'shimmer':   'shimmer 1.6s linear infinite',
        'pulse-dot': 'pulseDot 2s ease-in-out infinite',
      },
      keyframes: {
        fadeUp: {
          '0%':   { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%':   { backgroundPosition: '-400px 0' },
          '100%': { backgroundPosition: '400px 0' },
        },
        pulseDot: {
          '0%, 100%': { transform: 'scale(1)', opacity: '1' },
          '50%':      { transform: 'scale(1.8)', opacity: '0.5' },
        },
      },
    },
  },
  plugins: [],
}
