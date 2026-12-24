// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    setupFiles: "./test/vitest.setup.ts",
    // 共有テスト用ディレクトリ（test/testDir.ts の TEST_DIR_PATH と、
    // test/vitest.setup.ts で設定する CONTINUE_GLOBAL_DIR）は VITEST_POOL_ID により
    // ワーカー毎へ一意化しているため、ファイル単位の並列実行が安全。
    fileParallelism: true,
    // fork ワーカーは各プロセスが重いネイティブモジュールを読むため、既定
    // （=論理コア数）で並列化するとメモリ逼迫で遅化・ハングする。物理コア相当の
    // 50% に抑えるのが実測で最速だった（core: 逐次 198s → 50% 115s）。
    maxWorkers: "50%",
    include: ["**/*.vitest.ts"],
    testTimeout: 10000,
    environment: "node",
    globals: true,
  },
});
