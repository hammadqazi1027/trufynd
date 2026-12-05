/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F2EEE2',
        cream: '#FAF7EE',
        ink: '#2A2E22',
        muted: '#6B6A59',
        line: '#DDD5C4',
        forest: {
          DEFAULT: '#4A5638',
          deep: '#333C26',
          soft: '#5D6B49',
        },
        mint: {
          DEFAULT: '#DDE4CE',
          soft: '#EFF3E7',
          deep: '#C9D6B6',
        },
        gold: {
          DEFAULT: '#D89A6E',
          soft: '#F3DFD2',
          deep: '#8E4F31',
        },
        safe: { DEFAULT: '#4C7A4B', soft: '#E5F0DF', deep: '#356135' },
        caution: { DEFAULT: '#B07C2C', soft: '#F8EDD8', deep: '#7A5318' },
        risk: { DEFAULT: '#B1503E', soft: '#F7E5DF', deep: '#7E3226' },
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(42,46,34,.05), 0 10px 30px -18px rgba(42,46,34,.2)',
        card: '0 2px 4px rgba(42,46,34,.04), 0 20px 45px -28px rgba(42,46,34,.3)',
        lift: '0 4px 8px rgba(42,46,34,.05), 0 30px 60px -30px rgba(42,46,34,.38)',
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
