import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 60000,
  use: { baseURL: "http://127.0.0.1:4173", actionTimeout: 10000 },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        launchOptions: { executablePath: process.env.CHROMIUM_PATH },
      },
    },
    ...(process.env.ALL_ENGINES
      ? (["firefox", "webkit"] as const).map((browserName) => ({
          name: browserName,
          testMatch: /devices\.spec\.ts/,
          use: { browserName },
        }))
      : []),
  ],
  webServer: {
    command: "npm start -- --host 127.0.0.1 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
  },
});
