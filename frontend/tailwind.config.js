const { fontFamily } = require("tailwindcss/defaultTheme");

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1200px", /* Max width per design system */
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        /* Design System Semantic Colors */
        cognito: {
          primary: "#2563EB",      /* Primary Accent */
          secondary: "#14B8A6",    /* Secondary Accent */
          accent: "#14B8A6",       /* Secondary Accent alias */
          success: "#22C55E",      /* High Mastery */
          warning: "#F59E0B",      /* Medium Confidence */
          danger: "#EF4444",       /* Low Confidence */
          dark: "#0F172A",         /* Primary Background */
          surface: "#1E293B",      /* Slightly elevated surface */
          border: "#334155",       /* Border color */
          white: "#F8FAFC",        /* Neutral Soft White */
        },
        /* Confidence/Mastery specific colors */
        mastery: {
          high: "#22C55E",
          medium: "#F59E0B",
          low: "#EF4444",
        },
      },
      /* 8px spacing system */
      spacing: {
        'unit': '8px',
        '0.5': '4px',
        '1': '8px',
        '1.5': '12px',
        '2': '16px',
        '2.5': '20px',
        '3': '24px',
        '3.5': '28px',
        '4': '32px',
        '5': '40px',
        '6': '48px',
        '7': '56px',
        '8': '64px',
        '9': '72px',
        '10': '80px',
        '11': '88px',
        '12': '96px',
      },
      borderRadius: {
        lg: "var(--radius)", /* 16px for cards */
        md: "calc(var(--radius) - 4px)", /* 12px */
        sm: "calc(var(--radius) - 8px)", /* 8px */
        button: "var(--radius-button)", /* 10px for buttons */
      },
      maxWidth: {
        'container': '1200px',
      },
      fontFamily: {
        sans: ["Inter", "var(--font-sans)", ...fontFamily.sans],
        mono: ["var(--font-mono)", ...fontFamily.mono],
      },
      fontSize: {
        'h1': ['40px', { lineHeight: '1.2', fontWeight: '700' }],
        'h2': ['32px', { lineHeight: '1.3', fontWeight: '600' }],
        'body': ['16px', { lineHeight: '1.5', fontWeight: '400' }],
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "pulse-glow": {
          "0%, 100%": { opacity: "0.6", transform: "scale(1)" },
          "50%": { opacity: "1", transform: "scale(1.05)" },
        },
        "fade-in": {
          from: { opacity: "0", transform: "translateY(10px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "progress-fill": {
          from: { transform: "translateX(-100%)" },
          to: { transform: "translateX(var(--progress-value, 0%))" },
        },
        "scale-in": {
          from: { transform: "scale(0.95)", opacity: "0" },
          to: { transform: "scale(1)", opacity: "1" },
        },
        "node-hover": {
          from: { transform: "scale(1)" },
          to: { transform: "scale(1.1)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "pulse-glow": "pulse-glow 2s ease-in-out infinite",
        "fade-in": "fade-in 0.5s ease-out",
        "progress-fill": "progress-fill 0.7s ease-out forwards",
        "scale-in": "scale-in 0.2s ease-out",
        "node-hover": "node-hover 0.2s ease-out forwards",
      },
      /* Transition for hover effects */
      transitionDuration: {
        'hover': '200ms',
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
