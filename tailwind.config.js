/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0B0910',
        panel: '#161022',
        line: '#2B2140',
        chalk: '#F4EDDE',
        dim: '#9C92AC',
        pink: '#FF3D8A',
        amber: '#FFB021',
        cyanx: '#3DE8E0',
        // Liar's Club — speakeasy
        oxblood: '#7E1D33',
        brass: '#D9A441',
        felt: '#173D2E',
        // Chopping Block — butcher industrial
        hazard: '#FFC53D',
        meat: '#E23B2E',
        // Final Stand — glitch
        volt: '#FF2BD1',
        ice: '#39D6FF',
      },
      fontFamily: {
        neon: ['Monoton', 'cursive'],
        display: ['"Big Shoulders Display"', 'sans-serif'],
        body: ['Barlow', 'sans-serif'],
        cond: ['"Barlow Condensed"', 'sans-serif'],
        speakeasy: ['"Yeseva One"', 'serif'],
        mono: ['"Space Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
