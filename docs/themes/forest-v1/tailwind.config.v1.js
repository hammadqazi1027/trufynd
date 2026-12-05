/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F6F2E9',
        cream: '#FCFAF5',
        ink: '#12231C',
        muted: '#5E6B63',
        line: '#E4DCCE',
        forest: {
          DEFAULT: '#0E3F35',
          deep: '#092D26',
          soft: '#155448',
        },
        mint: {
          DEFAULT: '#DCEEE4',
          soft: '#EEF6F1',
          deep: '#BFE2D1',
        },
        gold: {
          DEFAULT: '#C68A37',
          soft: '#F4E6CB',
          deep: '#8A5A1B',
        },
        safe: { DEFAULT: '#187A52', soft: '#E4F3EA', deep: '#0E5A3B' },
        caution: { DEFAULT: '#A96808', soft: '#FBF0D9', deep: '#7E4E06' },
        risk: { DEFAULT: '#B23A30', soft: '#FAE7E3', deep: '#862A23' },
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(18,35,28,.05), 0 10px 30px -18px rgba(18,35,28,.18)',
        card: '0 2px 4px rgba(18,35,28,.04), 0 20px 45px -28px rgba(18,35,28,.28)',
        lift: '0 4px 8px rgba(18,35,28,.05), 0 30px 60px -30px rgba(18,35,28,.35)',
        inset: 'inset 0 1px 0 rgba(255,255,255,.5)',
      },
      borderRadius: {
        '4xl': '2rem',
        '5xl': '2.5rem',
      },
      maxWidth: {
        shell: '1240px',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(18px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        float: {
          '0%,100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        'pulse-dot': {
          '0%,100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '.55', transform: 'scale(.85)' },
        },
      },
      animation: {
        'fade-up': 'fade-up .7s cubic-bezier(.2,.7,.2,1) both',
        float: 'float 7s ease-in-out infinite',
        shimmer: 'shimmer 1.8s infinite',
        'pulse-dot': 'pulse-dot 2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
