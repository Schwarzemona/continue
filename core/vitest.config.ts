// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: "./test/vitest.global-setup.ts",
    setupFiles: "./test/vitest.setup.ts",
    // 共有テスト用ディレクトリ（test/testDir.ts の TEST_DIR_PATH は os.tmpdir() 配下の
    // 固定パス、および getContinueGlobalPath 配下の .utils）を複数テストファイルが共有するため、
    // ファイル並列実行すると setUp/tearDown が他ワーカーの読取と競合する（ENOENT/EEXIST）。
    // 並列化するにはテストごとに一意ディレクトリへ作り替える必要があり、現状は逐次実行が安全。
    fileParallelism: false,
    include: ["**/*.vitest.ts"],
    testTimeout: 10000,
    environment: "node",
    globals: true,
  },
});
