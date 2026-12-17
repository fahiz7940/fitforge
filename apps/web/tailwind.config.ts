import type { Config } from 'tailwindcss';

/**
 * FitForge design tokens. Colours are CSS variables (RGB triplets) defined in src/styles/index.css so the dark/light
 * themes swap by toggling a class on <html>. Components never use raw hex values.
 */
const c = (v: string) => `rgb(var(${v}) / <alpha-value>)`;

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    screens: { sm: '640px', md: '768px', lg: '1024px', xl: '1280px', '2xl': '1536px' },
    extend: {
      colors: {
        bg: c('--bg'),
        surface: { 1: c('--surface-1'), 2: c('--surface-2'), 3: c('--surface-3') },
        ink: c('--text'),
        muted: c('--muted'),
        line: c('--line'),
        volt: { DEFAULT: c('--volt'), ink: c('--volt-ink'), fg: c('--volt-fg') },
        cyan: c('--cyan'),
        violet: c('--violet'),
        success: c('--success'),
        warning: c('--warning'),
        danger: c('--danger'),
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
        xs: ['0.75rem', { lineHeight: '1.1rem' }],
        sm: ['0.875rem', { lineHeight: '1.35rem' }],
        base: ['1rem', { lineHeight: '1.55rem' }],
        lg: ['1.125rem', { lineHeight: '1.7rem' }],
        xl: ['1.375rem', { lineHeight: '1.8rem' }],
        '2xl': ['1.75rem', { lineHeight: '2.1rem', letterSpacing: '-0.01em' }],
        '3xl': ['2.25rem', { lineHeight: '2.6rem', letterSpacing: '-0.02em' }],
        '4xl': ['3rem', { lineHeight: '3.2rem', letterSpacing: '-0.03em' }],
        '5xl': ['clamp(2.75rem, 6vw, 4rem)', { lineHeight: '1.05', letterSpacing: '-0.035em' }],
        '6xl': ['clamp(3rem, 8.5vw, 5.75rem)', { lineHeight: '0.98', letterSpacing: '-0.045em' }],
      },
      spacing: { 4.5: '1.125rem', 13: '3.25rem', 15: '3.75rem', 18: '4.5rem', 22: '5.5rem' },
      borderRadius: { sm: '8px', md: '12px', lg: '16px', xl: '24px', '2xl': '32px' },
      boxShadow: {
        card: 'inset 0 1px 0 rgb(255 255 255 / 0.04), 0 8px 24px rgb(0 0 0 / 0.28)',
        lift: '0 18px 40px -12px rgb(0 0 0 / 0.5)',
        glow: '0 0 0 1px rgb(var(--volt) / 0.35), 0 0 32px rgb(var(--volt) / 0.22)',
        'glow-lg': '0 0 0 1px rgb(var(--volt) / 0.4), 0 0 60px rgb(var(--volt) / 0.3)',
        'glow-violet': '0 0 40px rgb(var(--violet) / 0.35)',
      },
      backgroundImage: {
        'grad-brand': 'linear-gradient(135deg, rgb(var(--cyan)) 0%, rgb(var(--violet)) 100%)',
        'grad-volt': 'linear-gradient(135deg, rgb(var(--volt)) 0%, rgb(var(--cyan)) 100%)',
        'grad-fade': 'linear-gradient(180deg, transparent 0%, rgb(var(--bg)) 100%)',
      },
      transitionTimingFunction: { out: 'cubic-bezier(.16,1,.3,1)', spring: 'cubic-bezier(.34,1.56,.64,1)' },
      transitionDuration: { fast: '120ms', base: '200ms', slow: '360ms' },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-10px)' } },
        'pulse-glow': { '0%,100%': { opacity: '0.55' }, '50%': { opacity: '1' } },
        marquee: { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-50%)' } },
        'spin-slow': { to: { transform: 'rotate(360deg)' } },
        pop: { '0%': { transform: 'scale(0.6)', opacity: '0' }, '60%': { transform: 'scale(1.15)' }, '100%': { transform: 'scale(1)', opacity: '1' } },
      },
      animation: {
        shimmer: 'shimmer 1.6s infinite',
        float: 'float 6s ease-in-out infinite',
        'pulse-glow': 'pulse-glow 2.4s ease-in-out infinite',
        marquee: 'marquee 40s linear infinite',
        'spin-slow': 'spin-slow 18s linear infinite',
        pop: 'pop 0.45s cubic-bezier(.34,1.56,.64,1) both',
      },
      zIndex: { nav: '40', sheet: '50', toast: '60', modal: '70' },
    },
  },
  plugins: [],
} satisfies Config;
