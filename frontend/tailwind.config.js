/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        void: '#070711',
        surface: '#0d0d1d',
        elevated: '#14142b',
        panel: '#191936',
        border: 'rgba(139, 92, 246, 0.16)',
        accent: {
          DEFAULT: '#8b5cf6',
          indigo: '#6366f1',
          violet: '#a855f7',
          glow: 'rgba(139, 92, 246, 0.35)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
      },
      backgroundImage: {
        'sonic-gradient': 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 50%, #a855f7 100%)',
        'sonic-radial':
          'radial-gradient(circle at 20% 0%, rgba(99, 102, 241, 0.22), transparent 45%), radial-gradient(circle at 80% 10%, rgba(168, 85, 247, 0.16), transparent 42%)',
      },
      boxShadow: {
        glow: '0 0 32px -8px rgba(139, 92, 246, 0.45)',
        glass: '0 8px 32px rgba(3, 3, 12, 0.5)',
      },
    },
  },
  plugins: [],
};
