/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        oat: {
          50: '#FFFDFB',
          100: '#FAF6F1',
          200: '#F3ECE4',
          300: '#E6DACD',
          400: '#CFC0B0',
        },
        cocoa: {
          900: '#4A372B',
          700: '#6B5445',
          500: '#8E7868',
          400: '#AE9A8B',
        },
        rosecream: {
          50: '#FAF0EE',
          100: '#F4DFDC',
          400: '#DF9B94',
          500: '#D68C84',
          600: '#BE7168',
        },
        sage: {
          50: '#EEF4EF',
          100: '#DCE8DE',
          500: '#7E9A84',
          600: '#5F7C65',
        },
        honey: {
          50: '#FBF5E6',
          100: '#F5E7C6',
          500: '#D4AE6E',
          600: '#A57E3F',
        },
      },
      fontFamily: {
        serif: ['"Noto Serif TC"', '"Songti TC"', 'Georgia', 'serif'],
        sans: ['"Noto Sans TC"', '-apple-system', 'BlinkMacSystemFont', '"PingFang TC"', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 6px 24px -6px rgba(110, 84, 64, 0.09)',
        card: '0 2px 12px -2px rgba(110, 84, 64, 0.06)',
        fab: '0 10px 24px -4px rgba(214, 140, 132, 0.45)',
      },
    },
  },
  plugins: [],
};
