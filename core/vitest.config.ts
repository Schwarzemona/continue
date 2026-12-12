// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: "./test/vitest.global-setup.ts",
    setupFiles: "./test/vitest.setup.ts",
    fileParallelism: false,
    include: ["**/*.vitest.ts"],
    testTimeout: 10000,
    environment: "node",
    globals: true,
  },
});
