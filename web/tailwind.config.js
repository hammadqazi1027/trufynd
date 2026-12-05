/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F4F6F8',
        cream: '#FFFFFF',
        ink: '#0B1220',
        muted: '#5B6472',
        line: '#E3E7EE',
        forest: {
          DEFAULT: '#1D4ED8',
          deep: '#0B1B3A',
          soft: '#3B82F6',
        },
        mint: {
          DEFAULT: '#DCE7FF',
          soft: '#EDF3FF',
          deep: '#BFD3FF',
        },
        gold: {
          DEFAULT: '#FB923C',
          soft: '#FFF0E4',
          deep: '#C2410C',
        },
        safe: { DEFAULT: '#16A34A', soft: '#DCFCE7', deep: '#166534' },
        caution: { DEFAULT: '#D97706', soft: '#FEF3C7', deep: '#92400E' },
        risk: { DEFAULT: '#DC2626', soft: '#FEE2E2', deep: '#991B1B' },
      },
      fontFamily: {
        display: ['Sora', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(11,18,32,.05), 0 10px 30px -18px rgba(11,18,32,.18)',
        card: '0 2px 4px rgba(11,18,32,.04), 0 20px 45px -28px rgba(11,18,32,.28)',
        lift: '0 4px 8px rgba(11,18,32,.05), 0 30px 60px -30px rgba(11,18,32,.35)',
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
