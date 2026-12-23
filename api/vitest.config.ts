import { defineConfig } from "vitest/config";

try {
  process.loadEnvFile("../.env");
} catch {
  // No .env file (for example in CI): the variables come from the environment instead.
}

export default defineConfig({
  test: {
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL!,
      COOKIE_SECURE: "false",
      // Tests sign up many users from the same IP; the rate limiter itself has its own test.
      AUTH_RATE_LIMIT: "100000",
      AI_RATE_LIMIT: "100000",
      AI_SERVICE_URL: "",
      APP_ORIGIN: "",
    },
    globalSetup: "./test/global-setup.ts",
    fileParallelism: false,
  },
});
