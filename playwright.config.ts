import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

// A production build with its own throwaway database, so tests never touch your local data.
const PORT = "3100";
// A new random login per run. Test workers inherit it from this process.
process.env.E2E_LOGIN ??= randomBytes(12).toString("hex");
process.env.ADMIN_EMAIL = "e2e@example.test";
process.env.ADMIN_PASSWORD = process.env.E2E_LOGIN;

export default defineConfig({
  testDir: "tests/e2e",
  workers: 1, // tests share one database
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  webServer: {
    command: "npm run build && npx tsx scripts/dev.ts start --reset",
    url: `http://localhost:${PORT}`,
    timeout: 240_000,
    env: { ADMIN_EMAIL: process.env.ADMIN_EMAIL, ADMIN_PASSWORD: process.env.ADMIN_PASSWORD, PORT, DATABASE_URL: "postgres://postgres:postgres@127.0.0.1:54330/postgres", DATABASE_POOL_MAX: "1", PGLITE_DIR: ".data/e2e", UPLOADS_DIR: ".data/e2e-uploads" },
  },
  projects: [
    { name: "chrome", use: { ...devices["Desktop Chrome"] } },
    { name: "safari-engine", use: { ...devices["Desktop Safari"] }, grep: /@safari/ },
    { name: "phone", use: { ...devices["iPhone 14"] }, grep: /@phone/ },
  ],
});
