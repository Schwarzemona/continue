---
name: coreのvitest並列化はmaxWorkersを物理コア相当に絞る
copyright: © 2026 Schwarzemona All rights reserved.
---

# core の vitest 並列化は maxWorkers を物理コア相当に絞る

## 事実

- Vitest 5 の既定 pool は **forks**（ワーカーは別プロセス）。既定 `maxWorkers` は**論理コア数**に一致する。
- core のテストは fork ごとに onnxruntime / tree-sitter / sqlite 等の重いネイティブモジュールを各プロセスが読み込む。論理コア数ぶん fork を積むと**メモリ逼迫 → スワップ → ハング（hook/test のタイムアウト）**を招き、かえって遅くなる。
- 実測（Ryzen 5700X3D: 論理16/物理8、`IGNORE_API_KEY_TESTS=true`、2121 テスト）:
  - 逐次（`--no-file-parallelism`）: **198s**（全パス）
  - 並列・既定 maxWorkers(16): **236s**（1失敗=動的import の60sハング）
  - 並列・`maxWorkers=8`（物理コア相当）: **115s**（全パス）
  - 並列・`maxWorkers:"50%"`（config 既定）: **68〜115s**（全パス）
- メモリ逼迫の主因は外部プロセス（IDE・エージェント/LLMランタイム）の占有でもある。開発マシンは常に RAM に余裕がある前提にしない。

## 落とし穴: import 合計は wall 時間ではない

- vitest 末尾の `Import ... NNNN s total, 72% of tracked time` は**全ワーカーの import 経過時間の合計**であり、実待ち時間（wall）ではない。並列では fork 数ぶん水増しされる。
- 実測で見るべきは `Duration` 行と、外側で取った wall タイマー。上の 236s に対し import 合計は 2151s だったが、wall は 236s だった。

## 対処: 共有テストディレクトリをワーカー毎に一意化して並列を安全にする

並列化すると、全テストが共有していた固定パス同士が競合する（ENOENT/EEXIST）。`VITEST_POOL_ID`（ワーカー毎に一意）で分離する。

```typescript
// core/test/testDir.ts
const workerId = process.env.VITEST_POOL_ID ?? "0";
export const TEST_DIR_PATH = path.join(
  os.tmpdir(),
  `testWorkspaceDir-${workerId}`,
);
```

```typescript
// core/test/vitest.setup.ts（setupFiles。paths.ts が module load で env を読むため、
// globalSetup ではなく setupFiles で設定する）
const workerId = process.env.VITEST_POOL_ID ?? "0";
const continueGlobalDir = path.resolve(
  process.cwd(),
  "test",
  ".continue-test",
  workerId,
);
process.env.CONTINUE_GLOBAL_DIR = continueGlobalDir;
if (!(globalThis as Record<string, unknown>).__continueGlobalDirInitialized) {
  (globalThis as Record<string, unknown>).__continueGlobalDirInitialized = true;
  fs.rmSync(continueGlobalDir, { recursive: true, force: true });
  fs.mkdirSync(continueGlobalDir, { recursive: true });
}
```

- 同一ワーカー内はファイルが逐次実行なので同じディレクトリを再利用して安全。ワーカー間だけ分離すればよい。
- `isolate: true`（既定）でモジュールはファイル毎に再評価されるため、`testDir.ts` の top-level 定数・`fixtures.ts` のシングルトン・`paths.ts` の env キャッシュはすべてそのワーカー値に自動追従する。テストファイル個別の編集は不要。

## 設定

```typescript
// core/vitest.config.ts
test: {
  setupFiles: "./test/vitest.setup.ts",
  fileParallelism: true,
  maxWorkers: "50%", // 物理コア相当。既定(=論理数)の fork 過多を避ける
}
```

## 関連ファイル

- `core/vitest.config.ts`
- `core/test/testDir.ts`
- `core/test/vitest.setup.ts`
- `core/test/testEnv.vitest.ts`（`CONTINUE_GLOBAL_DIR` が `.continue-test/<poolId>` であることを検証）
