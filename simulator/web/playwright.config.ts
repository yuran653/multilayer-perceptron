import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";

// Drives the installed Google Chrome (no browser download); the test file starts the built binary itself.
export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts", // not *.test.*, so Vitest ignores it
  workers: 1,
  timeout: 180_000, // a stuck step fails in minutes, not hours
  expect: { timeout: 10_000 },
  reporter: "list",
  outputDir: join(tmpdir(), "sim-e2e-results"),
  use: { channel: "chrome", headless: true, ignoreHTTPSErrors: true, reducedMotion: "no-preference", actionTimeout: 10_000 },
});
