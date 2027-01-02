---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 086: core の Vitest はワーカー毎ディレクトリ隔離と maxWorkers 上限で並列化する

## 状態

受理済み（2026-12-24）。上流コミット `6cdefaeea` が `fileParallelism: false` にしていた決定を実測により置き換える。

## 背景

- `core` の `npm test` は 176 ファイル・import/CPU 律速で、逐次実行（`fileParallelism: false`）で約 198s かかっていた
- `fileParallelism: false` は上流が入れたもので、全テストが共有する固定パス（`test/testDir.ts` の `TEST_DIR_PATH = os.tmpdir()/testWorkspaceDir`、および `CONTINUE_GLOBAL_DIR` 配下の `.utils`/config/index）を複数ファイルが同時に触ると ENOENT/EEXIST 競合するため、無効化されていた
- 単純に `fileParallelism: true` にすると失敗 132 件の競合が再発。共有ディレクトリの作り替えが解だが、影響範囲が読めない
- 並列化しても import 律速で遅いだけに見えたが、実測で既定 `maxWorkers`（=論理コア数）の fork 過多がメモリ逼迫→60s ハングを招いていた（236s/1失敗）。これは環境要因で、`maxWorkers` 上限で解消できる

## 決定

1. `core/vitest.config.ts` を `fileParallelism: true` にする
2. 共有テストディレクトリを `VITEST_POOL_ID`（ワーカー毎に一意）で分離する
   - `test/testDir.ts`: `TEST_DIR_PATH` を `os.tmpdir()/testWorkspaceDir-<poolId>` へ
   - `test/vitest.setup.ts`: `CONTINUE_GLOBAL_DIR` を `test/.continue-test/<poolId>` へ（`paths.ts` が module load で env を読むため、`globalSetup` ではなく `setupFiles` で設定）
   - `test/vitest.global-setup.ts` を廃止、`test/testEnv.vitest.ts` の検証を `.continue-test/<poolId>` へ更新
3. `maxWorkers: "50%"`（物理コア相当）で fork 数を抑える。既定（論理コア数）の fork 過多によるメモリ逼迫を避ける

## 影響

- プラス: 実測で `npm test` が 198s → 68〜115s（約 42〜65% 短縮）、全 2121 テストがパス
- プラス: 共有ディレクトリ競合がワーカー分離で構造的に解消。同一ワーカー内は逐次実行なので再利用も安全
- プラス: `isolate: true`（既定）により `testDir.ts` 定数・`fixtures.ts` シングルトン・`paths.ts` env キャッシュは自動でワーカー値に追従し、テストファイル個別の編集は不要
- マイナス: テストは固定パスに依存できなくなる（`testEnv.vitest.ts` の命名検証も変更）。tmp に `testWorkspaceDir-<poolId>`、`core/test/.continue-test/<poolId>` がワーカー数ぶん残る（いずれも gitignore 外/内）
- マイナス: `maxWorkers` は環境依存。IDE・エージェント等でメモリが逼迫する環境では 50% でもハングし得るため、必要に応じ 25% へ緩和する余地を残す
- 注意: 既定 `maxWorkers` のままの並列化はメモリ逼迫環境で 236s+ハングと**逆効果**。`maxWorkers` 上限はこの決定の前提条件
