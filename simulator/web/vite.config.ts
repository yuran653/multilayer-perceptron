import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { environment: "jsdom", css: { include: [/theme\.css/] } }, // theme tests read theme.css?raw
});
