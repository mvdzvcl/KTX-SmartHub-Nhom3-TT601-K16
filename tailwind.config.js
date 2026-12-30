/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        ink: {
          // Light surface tokens
          page: '#f5f7fa',
          sidebar: '#eef1f5',
          card: '#ffffff',
          raised: '#eceff4',
          // Dark surface tokens
          'dark-deep': '#07080d',
          'dark-page': '#0b0d14',
          'dark-card': '#11141c',
          'dark-raised': '#1a1e28',
          // Accent
          accent: '#1d4ed8',
          'accent-hover': '#1e40af',
        },
      },
      boxShadow: {
        sm: '0 1px 2px rgba(0, 0, 0, 0.05)',
        card: '0 1px 2px rgba(0, 0, 0, 0.04)',
        float: '0 8px 24px rgba(0, 0, 0, 0.06)',
        'dark-float': '0 12px 32px rgba(0, 0, 0, 0.45)',
      },
      transitionTimingFunction: {
        unslop: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};
