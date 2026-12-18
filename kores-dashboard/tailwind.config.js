/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          primary: '#14243A',
          secondary: '#1D3557',
        },
        accent: '#3478F6',
        bg: '#F5F7FB',
        card: '#FFFFFF',
        text: {
          primary: '#172033',
          secondary: '#718096',
        },
        success: '#16A36A',
        warning: '#E5A000',
        danger: '#DC5252',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
