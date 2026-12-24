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
        sans: ['"Inter"', '"Noto Sans TC"', '"Noto Sans SC"', 'system-ui', 'sans-serif'],
        serif: ['"Newsreader"', '"Noto Serif TC"', '"Noto Serif SC"', 'Georgia', 'serif'],
      },
      colors: {
        canvas: '#FAF9F5',
        surface: '#FFFFFF',
        subtle: '#F3F1EA',
        line: '#E6E2D8',
        'line-strong': '#D5CFC2',
        ink: '#1F1E1D',
        'ink-secondary': '#57544E',
        'ink-muted': '#7D7971',
        terracotta: {
          50: '#FDF4F0',
          100: '#F9E5DC',
          200: '#F2C9B8',
          300: '#E8A58C',
          400: '#DE8565',
          500: '#D97757',
          600: '#C26142',
          700: '#A14D33',
          800: '#7D3B28',
          900: '#5C2C1E',
        },
        sage: {
          50: '#F4F7F4',
          100: '#E4ECE5',
          500: '#5F7A61',
          600: '#4C644E',
        },
        amberwarm: {
          50: '#FDF8EC',
          100: '#F9EDD0',
          600: '#A36D1B',
          700: '#825512',
        },
      },
      boxShadow: {
        soft: '0 1px 2px rgba(31, 30, 29, 0.04), 0 6px 20px rgba(31, 30, 29, 0.04)',
        card: '0 1px 3px rgba(31, 30, 29, 0.05)',
        hover: '0 4px 16px rgba(31, 30, 29, 0.07)',
      },
    },
  },
  darkMode: 'class',
  plugins: [
    heroui({
      defaultTheme: 'light',
      themes: {
        light: {
          colors: {
            background: '#FAF9F5',
            foreground: '#1F1E1D',
            focus: '#D97757',
            default: {
              50: '#FAF9F5',
              100: '#F3F1EA',
              200: '#E6E2D8',
              300: '#D5CFC2',
              400: '#B5AFA2',
              500: '#7D7971',
              600: '#57544E',
              700: '#3D3B37',
              800: '#2B2926',
              900: '#1F1E1D',
              DEFAULT: '#F3F1EA',
              foreground: '#1F1E1D',
            },
            primary: {
              50: '#FDF4F0',
              100: '#F9E5DC',
              200: '#F2C9B8',
              300: '#E8A58C',
              400: '#DE8565',
              500: '#D97757',
              600: '#C26142',
              700: '#A14D33',
              800: '#7D3B28',
              900: '#5C2C1E',
              DEFAULT: '#D97757',
              foreground: '#FFFFFF',
            },
            success: {
              DEFAULT: '#5F7A61',
              foreground: '#FFFFFF',
            },
            warning: {
              DEFAULT: '#C78A2C',
              foreground: '#FFFFFF',
            },
            danger: {
              DEFAULT: '#B84A39',
              foreground: '#FFFFFF',
            },
          },
        },
      },
    }),
  ],
};
