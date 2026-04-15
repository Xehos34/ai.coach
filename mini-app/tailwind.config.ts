import type { Config } from 'tailwindcss';
import defaultTheme from 'tailwindcss/defaultTheme';

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // shadcn-compat (resolve via aliases set in globals.css)
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        card: { DEFAULT: 'var(--card)', foreground: 'var(--card-foreground)' },
        muted: { DEFAULT: 'var(--muted)', foreground: 'var(--muted-foreground)' },
        primary: { DEFAULT: 'var(--primary)', foreground: 'var(--primary-foreground)' },
        secondary: { DEFAULT: 'var(--secondary)', foreground: 'var(--secondary-foreground)' },
        destructive: { DEFAULT: 'var(--destructive)', foreground: 'var(--destructive-foreground)' },
        border: 'var(--border)',
        input: 'var(--input)',
        ring: 'var(--ring)',

        // gym-notebook v2 semantic tokens
        bg: 'var(--bg)',
        raised: 'var(--raised)',
        elevated: 'var(--elevated)',
        stroke: {
          DEFAULT: 'var(--stroke)',
          light: 'var(--stroke-light)',
        },
        teal: {
          DEFAULT: 'var(--teal)',
          muted: 'var(--teal-muted)',
          soft: 'var(--teal-soft)',
        },
        orange: {
          DEFAULT: 'var(--orange)',
          muted: 'var(--orange-muted)',
        },
        red: {
          DEFAULT: 'var(--red)',
          muted: 'var(--red-muted)',
        },
        t1: 'var(--t1)',
        t2: 'var(--t2)',
        t3: 'var(--t3)',
        t4: 'var(--t4)',
      },
      fontFamily: {
        sans: ['"DM Sans"', ...defaultTheme.fontFamily.sans],
        display: ['Bitter', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
} satisfies Config;
