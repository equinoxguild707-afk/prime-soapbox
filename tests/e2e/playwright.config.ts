import { defineConfig } from "@playwright/test";

/**
 * End-to-end verification: two independent browser sessions (two humans),
 * English–Italian exchange, translation display, original access and
 * persistence after refresh. Uses the system Chromium via executablePath.
 */
export default defineConfig({
  testDir: ".",
  timeout: 60_000,
  workers: 1,
  use: {
    baseURL: "http://localhost:3100",
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    },
  },
  webServer: {
    command: "npx next dev -p 3100",
    cwd: "../../apps/web",
    url: "http://localhost:3100",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATABASE_PATH: "/tmp/soapbox-e2e.db",
      TRANSLATION_PROVIDER: "offline",
      PORT: "3100",
    },
  },
});
