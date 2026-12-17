import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": resolve("src"), "server-only": resolve("tests/unit/empty.ts") } },
  test: { include: ["tests/unit/**/*.test.ts"], hookTimeout: 60_000 },
});
