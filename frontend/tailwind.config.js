/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        chocolate: {
          50: '#FBF8F6',
          100: '#F5ECE8',
          200: '#E7D5CD',
          300: '#CFAEA3',
          400: '#A46E62',
          500: '#754338',
          600: '#5C332B',
          700: '#4A2C2A', // Tom principal marrom chocolate
          800: '#3A201E',
          900: '#2A1514',
        },
        caramel: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          200: '#FDE68A',
          300: '#FCD34D',
          400: '#FBBF24',
          500: '#F59E0B',
          600: '#D97706', // Tom principal caramelo
          700: '#B45309',
          800: '#92400E',
          900: '#78350F',
        },
        offwhite: '#FAF8F5',
        warmborder: '#F0E6D8',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
