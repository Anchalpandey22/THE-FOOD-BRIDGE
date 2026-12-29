/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        emeraldBrand: {
          50: '#ECF7F2',
          100: '#D4EDE1',
          200: '#A9DBC4',
          300: '#76C1A0',
          400: '#3EA07A',
          500: '#14825D',
          600: '#0B6B4F',
          700: '#08543E',
          800: '#074030',
          900: '#052D22',
        },
        cream: {
          50: '#FDFAF5',
          100: '#FAF7F2',
          200: '#F2ECE1',
          300: '#E5DCCB',
          400: '#D1C5B0',
        },
        harvest: {
          50: '#FDF3EA',
          100: '#FAE2CB',
          200: '#F4C194',
          400: '#E4893F',
          500: '#D9772B',
          600: '#BE631E',
          700: '#964B16',
        },
        ink: {
          900: '#14261E',
          700: '#2E4037',
          500: '#5A6D64',
          400: '#7E8F87',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(20, 38, 30, 0.04), 0 4px 16px rgba(20, 38, 30, 0.04)',
        cardHover: '0 4px 12px rgba(20, 38, 30, 0.07), 0 12px 28px rgba(20, 38, 30, 0.06)',
      },
    },
  },
  plugins: [],
}
