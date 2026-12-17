import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { environment: "jsdom", css: { include: [/(theme|shell)\.css/] } }, // tests read theme.css and shell.css with ?raw
});
