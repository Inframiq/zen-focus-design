// Tests run in India's timezone, where the UTC date and the local date differ
// for the first 5.5 hours of every day. That catches UTC-date bugs.
process.env.TZ = "Asia/Kolkata";

module.exports = {
  preset: "jest-expo",
  setupFiles: ["<rootDir>/jest.setup.js"],
  moduleNameMapper: { "^@/(.*)$": "<rootDir>/src/$1" },
  testMatch: ["<rootDir>/src/**/__tests__/**/*.test.ts?(x)"],
  clearMocks: true,
};
