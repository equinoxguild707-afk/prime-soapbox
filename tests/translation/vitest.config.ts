import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/translation/**/*.test.ts"],
    environment: "node",
  },
});
