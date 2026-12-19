import type { Config } from 'tailwindcss';

/** Colours come from CSS variables (see src/styles/themes.css) so themes switch at runtime. */
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: v('bg'),
        card: v('card'),
        elevated: v('elevated'),
        border: v('border'),
        fg: v('fg'),
        muted: v('muted'),
        primary: { DEFAULT: v('primary'), foreground: v('primary-fg') },
        income: v('income'),
        expense: v('expense'),
        white: v('fg'),
      },
      borderRadius: { xl: '1rem', '2xl': '1.25rem', '3xl': '1.75rem' },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', 'Inter', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'sheet-up': { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } },
      },
      animation: {
        'fade-in': 'fade-in 160ms ease-out',
        'sheet-up': 'sheet-up 220ms cubic-bezier(0.32,0.72,0,1)',
      },
    },
  },
  plugins: [],
} satisfies Config;
