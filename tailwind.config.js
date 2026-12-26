/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: 'var(--brand-primary, #007A59)',
          'primary-hover': 'var(--brand-primary-hover, #006147)',
          'primary-soft': 'var(--brand-primary-soft, #E6F4EF)',
          'primary-dark': 'var(--brand-primary-dark, #004B37)',
          accent: 'var(--brand-accent, #C9241B)',
          'accent-hover': 'var(--brand-accent-hover, #A61C15)',
          'accent-soft': 'var(--brand-accent-soft, #FCEAE9)',
          surface: 'var(--brand-surface, #FFFFFF)',
          canvas: 'var(--brand-canvas, #F4F7F5)',
          ink: 'var(--brand-ink, #12211C)',
          muted: 'var(--brand-muted, #536860)',
          border: 'var(--brand-border, #DCE5E0)',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        soft: '0 2px 10px -2px rgba(18, 33, 28, 0.06), 0 1px 3px rgba(18, 33, 28, 0.04)',
        card: '0 4px 20px -4px rgba(18, 33, 28, 0.08), 0 2px 6px -2px rgba(18, 33, 28, 0.04)',
        pos: '0 10px 30px -10px rgba(0, 75, 55, 0.14)',
      },
    },
  },
  plugins: [],
};
