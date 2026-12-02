/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#17262e',
        muted: '#566a73',
        mist: '#eef3f3',
        line: '#d3dedf',
        brand: '#0d5c63',
        gap: '#c22f2f',
        caution: '#8a5a00',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'sans-serif'],
        narrow: ['var(--font-narrow)', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
