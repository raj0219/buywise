/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: 'rgb(var(--bg) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)',
        sub: 'rgb(var(--sub) / <alpha-value>)',
        lime: 'rgb(var(--lime) / <alpha-value>)',
        card: 'rgb(var(--card) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
      },
      fontFamily: {
        display: ['Manrope', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
      },
      borderRadius: { xl2: '20px', xl3: '24px' },
      boxShadow: {
        soft: '0 1px 2px rgb(23 25 20 / 0.04), 0 8px 24px -12px rgb(23 25 20 / 0.12)',
        lift: '0 2px 4px rgb(23 25 20 / 0.06), 0 18px 40px -16px rgb(23 25 20 / 0.25)',
      },
    },
  },
  plugins: [],
};
