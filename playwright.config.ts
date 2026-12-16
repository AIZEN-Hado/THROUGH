import { defineConfig, devices } from "@playwright/test";

const liveBase = process.env.THROUGH_TEST_BASE_URL;
const localBase = "http://127.0.0.1:3100";
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;

export default defineConfig({
  testDir: "./test/e2e",
  testMatch: liveBase ? "**/*.live.spec.ts" : "**/*.spec.ts",
  testIgnore: liveBase ? [] : "**/*.live.spec.ts",
  workers: 1,
  timeout: liveBase ? 150_000 : 120_000,
  reporter: "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: liveBase ?? localBase,
    launchOptions: executablePath ? { executablePath } : {},
    trace: "off",
  },
  webServer: liveBase
    ? undefined
    : {
        command: "pnpm dev --hostname 127.0.0.1 --port 3100",
        url: localBase + "/api/health",
        reuseExistingServer: false,
        timeout: 60_000,
        env: {
          APP_ORIGIN: localBase,
          NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "",
          CLERK_SECRET_KEY: "",
          NEXT_TELEMETRY_DISABLED: "1",
        },
      },
});
