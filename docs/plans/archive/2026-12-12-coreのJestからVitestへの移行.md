---
name: coreのJestからVitestへの完全移行
copyright: © 2026 Schwarzemona All rights reserved.
---

# coreのJestからVitestへの完全移行

## テーマの目的

coreディレクトリのJestテスト(`*.test.ts`)をすべてVitest(`*.vitest.ts`)へ移行し、Jest関連の依存・設定を完全に除去する。

## テーマのコンテキスト

- 現状: Jest 55ファイル(`*.test.ts`)、Vitest 100+ファイル(`*.vitest.ts`)が並存
- Jest設定: `jest.config.js` (ts-jest, ESM, maxWorkers:1, globalSetup)
- Vitest設定: `vitest.config.ts` (globalSetup, setupFiles, fileParallelism:false)
- 共通テストユーティリティ: `test/fixtures.ts`, `test/testDir.ts`, `indexing/test/indexing.ts`, `llm/llms/llmTestHarness.ts`

## テーマの作業計画

1. vitest.config.ts に testTimeout 等の不足設定を追加
2. jest.setup-after-env.js の内容を vitest.setup.ts に統合
3. 全 `*.test.ts` を `*.vitest.ts` にリネーム
4. Jest API → Vitest API 変換 (jest.fn→vi.fn, jest.spyOn→vi.spyOn, 等)
5. 型変換 (jest.Mock→Mock, jest.MockedFunction→MockedFunction)
6. llmTestHarness.ts / indexing/test/indexing.ts の更新
7. jest.config.js / jest.global-setup.ts / jest.setup-after-env.js 削除
8. package.json から jest/ts-jest/@types/jest/cross-env(不要なら) を除去
9. npm test スクリプトを vitest に統一
10. テスト実行で検証

## テーマでの問題

- 移行スクリプトの regex が改行を跨ぐ `jest\n.fn()` パターンを捕捉できず、複数ファイルに残存した
- スクリプトの `ensureVitestImport()` が既存の複数行 import 文の途中に `import { vi } from "vitest";` を不正挿入し、構文エラーが発生した（fetchFavicon, withExponentialBackoff, processTerminalStates）
- Jest では `cross-env` により `__dirname` がプロジェクトルートだったが、Vitest ではファイル所在ディレクトリになる。`asyncEncoder.ts` と `deterministic.vitest.ts` でパス解決が壊れた
- `vi.mock()` の hoisting 挙動が Jest と異なる。クラス export（`async-mutex` の `Mutex`）を `vi.fn()` でモックすると警告が出る
- 空の `describe` ブロックが Vitest では "No test found in suite" エラーになる
- `sqlite3` の default import に対するモックは `{ default: { Database: vi.fn() } }` 形式が必要

## 問題に対し試行したこと

- 一括移行スクリプト `migrate-jest-to-vitest.mjs` で 55 ファイルをリネーム + API 変換
- 2次修正スクリプト `fix-remaining-jest.mjs` で改行跨ぎパターンと import 挿入バグを一括修復
- `asyncEncoder.ts` の `workerCodeFilePath()` から Jest 特有の `NODE_ENV==="test"` 分岐を削除
- `deterministic.vitest.ts` の `__dirname` 相対パスから冗長な `"edit", "lazy"` を除去
- `AutocompleteLruCache.vitest.ts` の `async-mutex` モックを `class { acquire = acquire }` に変更
- `sqlite3` モックを `{ default: { Database: vi.fn() } }` に修正
- `sqlite` モックに `open()` の戻り値として mock db を設定
- `llm/index.vitest.ts` の空 describe を `describe.skip` に変更
- `tsconfig.json` / `tsconfig.npm.json` から `"jest"` types を除去

## このテーマで分かった情報

- Vitest 5.1.1 は `globals: true` で describe/it/expect をグローバル利用可能
- Vitest の `vi.mock()` は Jest の `jest.mock()` と同様に hoisting されるが、モックファクトリの戻り値の型がより厳密
- Vitest では `__dirname` は CommonJS と同じくファイル所在ディレクトリを指す（Jest + cross-env の挙動とは異なる）
- `IGNORE_API_KEY_TESTS=true` で API キー不要のテストのみ実行可能
- Vitest の `fileParallelism: false` + `isolate: true`（デフォルト）で全テストが安定動作
- 最終結果: 163 test files passed, 9 skipped, 2084 tests passed

## このテーマで新しく決めたこと

- `npm test` → `vitest run` に統一。`npm run vitest` は廃止
- テストファイル命名規則: `*.vitest.ts`（Jest の `*.test.ts` は使用しない）
- 移行スクリプトは使い捨てなので即削除
- `package.json` の `test` スクリプトが Vitest のみを参照する
- `tsconfig` の `types` に `"vitest/globals"` を追加してテストのグローバルを型解決する
- `packages/config-yaml` と `packages/continue-sdk` も同時に Vitest へ移行
