import { heroui } from '@heroui/react';

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
    './node_modules/@heroui/theme/dist/**/*.{js,ts,jsx,tsx}',
    './node_modules/@heroui/react/node_modules/@heroui/theme/dist/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Instrument Sans"', '"Noto Sans TC"', '"Noto Sans SC"', 'system-ui', 'sans-serif'],
        display: ['"Newsreader"', '"Noto Serif SC"', '"Noto Serif TC"', 'Georgia', 'serif'],
        serif: ['"Newsreader"', '"Noto Serif SC"', '"Noto Serif TC"', 'Georgia', 'serif'],
        mono: ['"DM Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: '#F8F7EE',
        surface: '#FDFCF8',
        subtle: '#F1F5F1',
        'subtle-deep': '#E4EFE8',
        line: '#D6DFD4',
        'line-strong': '#B8C9BA',
        'line-btn': '#9EB0A3',
        'line-btn-hover': '#6E8577',
        ink: '#172622',
        'ink-secondary': '#344741',
        'ink-muted': '#5F746C',
        emerald: {
          50: '#EEF8F3',
          100: '#D4EFE2',
          200: '#A8DFC6',
          300: '#7BCBA8',
          400: '#3CA47B',
          500: '#107A57',
          600: '#0B6346',
          700: '#084D37',
          800: '#063A2A',
          900: '#04291E',
        },
        mint: {
          DEFAULT: '#A8DFC6',
          soft: '#E6F5EE',
        },
        mustard: {
          DEFAULT: '#EAB64D',
          50: '#FDF7E7',
          100: '#F7E7BD',
          600: '#9A6E14',
          700: '#78540D',
        },
        signal: {
          DEFAULT: '#C94436',
          50: '#FDF0EE',
          100: '#F8D4CF',
          600: '#A83327',
          700: '#85261D',
        },
      },
      borderRadius: {
        card: '14px',
        btn: '10px',
        input: '8px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(23, 38, 34, 0.06), 0 18px 36px -22px rgba(23, 60, 48, 0.22)',
        hover: '0 2px 6px rgba(23, 38, 34, 0.08), 0 22px 42px -20px rgba(16, 122, 87, 0.24)',
        slip: '0 1px 1px rgba(23, 38, 34, 0.1), 0 10px 22px -10px rgba(23, 60, 48, 0.22)',
      },
    },
  },
  darkMode: 'class',
  plugins: [
    heroui({
      defaultTheme: 'light',
      layout: {
        radius: {
          small: '8px',
          medium: '10px',
          large: '14px',
        },
        borderWidth: {
          small: '1px',
          medium: '1px',
          large: '1.5px',
        },
      },
      themes: {
        light: {
          colors: {
            background: '#F8F7EE',
            foreground: '#172622',
            focus: '#107A57',
            default: {
              50: '#FDFCF8',
              100: '#F1F5F1',
              200: '#E4EFE8',
              300: '#D6DFD4',
              400: '#B8C9BA',
              500: '#5F746C',
              600: '#344741',
              700: '#253530',
              800: '#1D2B27',
              900: '#172622',
              DEFAULT: '#F1F5F1',
              foreground: '#172622',
            },
            primary: {
              50: '#EEF8F3',
              100: '#D4EFE2',
              200: '#A8DFC6',
              300: '#7BCBA8',
              400: '#3CA47B',
              500: '#107A57',
              600: '#0B6346',
              700: '#084D37',
              800: '#063A2A',
              900: '#04291E',
              DEFAULT: '#107A57',
              foreground: '#FAFDFB',
            },
            secondary: {
              DEFAULT: '#A8DFC6',
              foreground: '#172622',
            },
            success: {
              DEFAULT: '#107A57',
              foreground: '#FAFDFB',
            },
            warning: {
              DEFAULT: '#EAB64D',
              foreground: '#172622',
            },
            danger: {
              DEFAULT: '#C94436',
              foreground: '#FAFDFB',
            },
          },
        },
      },
    }),
  ],
};
