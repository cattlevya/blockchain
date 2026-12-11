/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      gridTemplateColumns: {
        16: 'repeat(16, minmax(0, 1fr))',
        32: 'repeat(32, minmax(0, 1fr))',
      },
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        elevated: 'var(--bg-elevated)',
        subtle: 'var(--border)',
        ink: 'var(--text-primary)',
        muted: 'var(--text-secondary)',
        cobalt: 'var(--accent-cobalt)',
        'accent-text': 'var(--text-accent)',
        lime: 'var(--accent-lime)',
        'lime-ink': 'var(--accent-lime-ink)',
        'lime-text': 'var(--accent-lime-text)',
        danger: 'var(--danger-text)',
        'danger-bg': 'var(--danger-bg)',
        'danger-solid': 'var(--danger-solid)',
      },
    },
  },
  plugins: [],
};
