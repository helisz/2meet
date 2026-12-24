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
        serif: ['"Noto Serif SC"', '"Noto Serif TC"', 'Georgia', 'serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: '#F2F1D7',
        surface: '#F7F6E3',
        subtle: '#E8E7C8',
        line: '#1F2D2B',
        'line-soft': '#C9CCB3',
        'line-strong': '#1F2D2B',
        ink: '#1F2D2B',
        'ink-secondary': '#3B4B47',
        'ink-muted': '#6B7A72',
        emerald: {
          50: '#EAF5F1',
          100: '#CDEAE0',
          200: '#9DD6C2',
          300: '#84D2B4',
          400: '#3CA48E',
          500: '#007B69',
          600: '#005C4E',
          700: '#00483D',
          800: '#00352D',
          900: '#00241F',
        },
        mint: {
          DEFAULT: '#84D2B4',
          soft: '#D9EFE5',
        },
        mustard: {
          DEFAULT: '#F0BC42',
          50: '#FBF3DC',
          100: '#F6E2AE',
          600: '#9E7411',
          700: '#78570A',
        },
        signal: {
          DEFAULT: '#D93829',
          50: '#FBEAE8',
          100: '#F5C9C4',
          600: '#B82D20',
          700: '#912218',
        },
      },
      borderRadius: {
        none: '0px',
      },
      boxShadow: {
        none: 'none',
        soft: 'none',
        card: 'none',
        hover: 'none',
      },
    },
  },
  darkMode: 'class',
  plugins: [
    heroui({
      defaultTheme: 'light',
      layout: {
        radius: {
          small: '0px',
          medium: '0px',
          large: '0px',
        },
        borderWidth: {
          small: '1px',
          medium: '1px',
          large: '1px',
        },
      },
      themes: {
        light: {
          colors: {
            background: '#F2F1D7',
            foreground: '#1F2D2B',
            focus: '#007B69',
            default: {
              50: '#F7F6E3',
              100: '#E8E7C8',
              200: '#D8D9B8',
              300: '#C2C7A6',
              400: '#8F9B8E',
              500: '#6B7A72',
              600: '#4C5C56',
              700: '#354541',
              800: '#273532',
              900: '#1F2D2B',
              DEFAULT: '#E8E7C8',
              foreground: '#1F2D2B',
            },
            primary: {
              50: '#EAF5F1',
              100: '#CDEAE0',
              200: '#9DD6C2',
              300: '#84D2B4',
              400: '#3CA48E',
              500: '#007B69',
              600: '#005C4E',
              700: '#00483D',
              800: '#00352D',
              900: '#00241F',
              DEFAULT: '#007B69',
              foreground: '#F2F1D7',
            },
            secondary: {
              DEFAULT: '#84D2B4',
              foreground: '#1F2D2B',
            },
            success: {
              DEFAULT: '#007B69',
              foreground: '#F2F1D7',
            },
            warning: {
              DEFAULT: '#F0BC42',
              foreground: '#1F2D2B',
            },
            danger: {
              DEFAULT: '#D93829',
              foreground: '#F2F1D7',
            },
          },
        },
      },
    }),
  ],
};
