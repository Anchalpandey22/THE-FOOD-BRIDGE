/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        emeraldBrand: {
          50: '#EAF4EF',
          100: '#CEE7DB',
          200: '#9DD0B8',
          300: '#64B290',
          400: '#2E8F69',
          500: '#187A5C',
          600: '#0E5A43',
          700: '#0A4735',
          800: '#083628',
          900: '#05261C',
        },
        cream: {
          50: '#FCF9F3',
          100: '#F5EFE4',
          200: '#ECE4D6',
          300: '#DFD4C2',
          400: '#C8B9A1',
        },
        harvest: {
          50: '#FDEFE6',
          100: '#FAD9C5',
          200: '#F4B690',
          400: '#E67A45',
          500: '#D65F27',
          600: '#B84D1B',
          700: '#8E3B15',
        },
        ink: {
          900: '#0F221A',
          700: '#283D34',
          500: '#54695F',
          400: '#7B8E85',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: 'inset 0 1px 0 rgba(255,255,255,0.75), 0 1px 2px rgba(15, 34, 26, 0.05), 0 10px 28px -12px rgba(15, 34, 26, 0.09)',
        cardHover: 'inset 0 1px 0 rgba(255,255,255,0.85), 0 6px 16px -4px rgba(15, 34, 26, 0.09), 0 20px 38px -14px rgba(15, 34, 26, 0.14)',
        btn: 'inset 0 1px 0 rgba(255,255,255,0.22), 0 6px 16px -6px rgba(14, 90, 67, 0.5)',
        btnWarm: 'inset 0 1px 0 rgba(255,255,255,0.28), 0 6px 16px -6px rgba(214, 95, 39, 0.5)',
      },
    },
  },
  plugins: [],
}
