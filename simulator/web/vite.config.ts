import { defineConfig } from "vitest/config";

export default defineConfig({
  build: { assetsInlineLimit: 0 }, // the CSP (default-src 'self') blocks data: URLs, so every asset is a file
  test: { environment: "jsdom", css: { include: [/(theme|shell)\.css/] } }, // tests read theme.css and shell.css with ?raw
});
