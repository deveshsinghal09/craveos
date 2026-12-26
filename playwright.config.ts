import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  use: {
    baseURL: "http://localhost:3000",
    ...(process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {}),
  },
  webServer: [
    ...(process.env.TEST_DATABASE_URL
      ? [
          {
            command: "pnpm db:migrate && pnpm --filter @craveos/server start",
            url: "http://127.0.0.1:4000/ready",
            env: {
              DATABASE_URL: process.env.TEST_DATABASE_URL,
              WEB_ORIGIN: "http://localhost:3000",
              NODE_ENV: "test",
            },
          },
        ]
      : []),
    {
      command: "pnpm --filter @craveos/web start",
      env: { CRAVEOS_INTERNAL_TOOLS: "1" },
      url: "http://localhost:3000",
      timeout: 60000,
    },
  ],
  projects: [
    { name: "desktop" },
    { name: "mobile", use: { viewport: { width: 375, height: 812 } } },
  ],
});
