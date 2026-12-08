/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Noto Sans Devanagari', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Bricolage Grotesque', 'Noto Sans Devanagari', 'system-ui', 'sans-serif']
      },
      colors: {
        ink: {
          50: '#F9FAFB',
          200: '#E5E7EB',
          600: '#4B5563',
          900: '#1F2937',
          DEFAULT: '#1F2937'
        },
        paper: '#F9FAFB',
        brand: {
          50: '#FFF7ED',
          100: '#FFEDD5',
          200: '#FED7AA',
          400: '#FB923C',
          500: '#F97316',
          600: '#EA580C',
          700: '#C2410C',
          800: '#9A3412'
        }
      },
      boxShadow: {
        card: '0 8px 24px -20px rgba(31,41,55,0.2)'
      }
    }
  },
  plugins: []
};
