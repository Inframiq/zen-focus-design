const { defineConfig, globalIgnores } = require("eslint/config");
const expo = require("eslint-config-expo/flat");
const globals = require("globals");

module.exports = defineConfig([
  globalIgnores(["android/**", "ios/**", "dist/**", ".expo/**", "expo-env.d.ts"]),
  expo,
  {
    // An HTML concern: React Native text shows quotes and apostrophes as written
    rules: { "react/no-unescaped-entities": "off" },
  },
  {
    files: ["jest.setup.js", "**/__tests__/**"],
    languageOptions: { globals: { ...globals.jest, ...globals.node } },
  },
]);
