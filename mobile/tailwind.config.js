/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        background: "#0F0F1A",
        surface: "#16172A",
        card: "#1E1F35",
        border: "#2A2B45",
        foreground: "#E8E6F0",
        muted: "#6B6B8A",
        gold: {
          DEFAULT: "#C9A84C",
          light: "#E8C96A",
        },
        indigo: {
          DEFAULT: "#3B3B8F",
          light: "#5B5BD6",
          dark: "#1E1E5A",
        },
        amber: "#D97706",
        destructive: "#EF4444",
      },
      fontFamily: {
        display: ["Marcellus_400Regular"],
        body: ["HankenGrotesk_400Regular"],
        "body-medium": ["HankenGrotesk_500Medium"],
        "body-semibold": ["HankenGrotesk_600SemiBold"],
      },
    },
  },
  plugins: [],
};
