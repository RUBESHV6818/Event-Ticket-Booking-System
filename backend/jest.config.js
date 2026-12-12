export default {
  testEnvironment: "node",
  testTimeout: 30000,
  testMatch: ["<rootDir>/tests/**/*.test.js"],
  setupFiles: ["<rootDir>/tests/setup-env.js"],
  clearMocks: true,
  coverageProvider: "v8",
  coverageDirectory: "<rootDir>/coverage",
  coverageReporters: ["text", "lcov", "json-summary"],
  collectCoverageFrom: [
    "src/app.js",
    "src/controllers/**/*.js",
    "src/middleware/**/*.js",
    "src/models/**/*.js",
    "src/routes/**/*.js",
    "src/services/**/*.js",
    "src/utils/**/*.js",
    "src/validators/**/*.js",
  ],
  coverageThreshold: {
    global: {
      statements: 95,
      branches: 85,
      functions: 98,
      lines: 95,
    },
  },
};

