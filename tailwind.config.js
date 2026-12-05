/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: 'rgb(var(--bg) / <alpha-value>)',
        background: 'rgb(var(--bg) / <alpha-value>)',
        surface: {
          DEFAULT: 'rgb(var(--surface) / <alpha-value>)',
          2: 'rgb(var(--surface-2) / <alpha-value>)',
          secondary: 'rgb(var(--surface-2) / <alpha-value>)',
        },
        line: 'rgb(var(--line) / <alpha-value>)',
        border: {
          DEFAULT: 'rgb(var(--line) / <alpha-value>)',
          subtle: 'rgb(var(--line) / 0.6)',
          hover: 'rgb(var(--line) / <alpha-value>)',
        },
        ink: {
          DEFAULT: 'rgb(var(--ink) / <alpha-value>)',
          muted: 'rgb(var(--muted) / <alpha-value>)',
        },
        foreground: {
          DEFAULT: 'rgb(var(--ink) / <alpha-value>)',
          muted: 'rgb(var(--muted) / <alpha-value>)',
          subtle: 'rgb(var(--muted) / <alpha-value>)',
        },
        muted: 'rgb(var(--muted) / <alpha-value>)',
        primary: {
          DEFAULT: 'rgb(var(--primary) / <alpha-value>)',
          hover: 'rgb(var(--primary-hover) / <alpha-value>)',
          soft: 'rgb(var(--primary-soft) / <alpha-value>)',
          subtle: 'rgb(var(--primary-soft) / <alpha-value>)',
          foreground: 'rgb(var(--on-primary) / <alpha-value>)',
        },
        'on-primary': 'rgb(var(--on-primary) / <alpha-value>)',
        'navy-deep': 'rgb(var(--navy-deep) / <alpha-value>)',
        gold: {
          DEFAULT: 'rgb(var(--gold) / <alpha-value>)',
          decor: 'rgb(var(--gold) / <alpha-value>)',
          ink: 'rgb(var(--gold-ink) / <alpha-value>)',
        },
        'gold-ink': 'rgb(var(--gold-ink) / <alpha-value>)',
        chart: {
          1: 'rgb(var(--chart-1) / <alpha-value>)',
          2: 'rgb(var(--chart-2) / <alpha-value>)',
          3: 'rgb(var(--chart-3) / <alpha-value>)',
          4: 'rgb(var(--chart-4) / <alpha-value>)',
          5: 'rgb(var(--chart-5) / <alpha-value>)',
        },
        success: {
          DEFAULT: 'rgb(var(--success) / <alpha-value>)',
          soft: 'rgb(var(--success-soft) / <alpha-value>)',
          subtle: 'rgb(var(--success-soft) / <alpha-value>)',
          foreground: 'rgb(var(--success) / <alpha-value>)',
        },
        warning: {
          DEFAULT: 'rgb(var(--warning) / <alpha-value>)',
          soft: 'rgb(var(--warning-soft) / <alpha-value>)',
          subtle: 'rgb(var(--warning-soft) / <alpha-value>)',
          foreground: 'rgb(var(--warning) / <alpha-value>)',
        },
        danger: {
          DEFAULT: 'rgb(var(--danger) / <alpha-value>)',
          soft: 'rgb(var(--danger-soft) / <alpha-value>)',
          subtle: 'rgb(var(--danger-soft) / <alpha-value>)',
          foreground: 'rgb(var(--danger) / <alpha-value>)',
        },
        info: {
          DEFAULT: 'rgb(var(--info) / <alpha-value>)',
          soft: 'rgb(var(--info-soft) / <alpha-value>)',
          subtle: 'rgb(var(--info-soft) / <alpha-value>)',
          foreground: 'rgb(var(--info) / <alpha-value>)',
        },
      },
      borderRadius: {
        btn: '12px',
        card: '20px',
      },
      fontFamily: {
        sans: ['"Manrope Variable"', 'Manrope', '"Manrope-Fallback"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Fraunces Variable"', 'Fraunces', '"Fraunces-Fallback"', 'Georgia', 'serif'],
        display: ['"Fraunces Variable"', 'Fraunces', '"Fraunces-Fallback"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono Variable"', 'JetBrains Mono', 'monospace'],
      },
      fontSize: {
        xs: ['0.75rem', { lineHeight: '1.35' }],
        sm: ['0.875rem', { lineHeight: '1.45' }],
        base: ['1rem', { lineHeight: '1.5' }],
        lg: ['1.125rem', { lineHeight: '1.55' }],
        xl: ['1.25rem', { lineHeight: '1.4' }],
        '2xl': ['1.75rem', { lineHeight: '1.25' }],
        '3xl': ['2rem', { lineHeight: '1.2' }],
        '4xl': ['2.5rem', { lineHeight: '1.15' }],
        display: ['clamp(2.25rem, 6vw, 4.5rem)', { lineHeight: '1.1' }],
      },
    },
  },
  plugins: [],
}
