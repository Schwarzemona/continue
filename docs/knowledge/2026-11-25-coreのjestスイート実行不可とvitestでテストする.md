# core の jest スイートは Node 26 環境で実行不可（vitest でテストする）

## 概要

2026-11-25 時点、`continue/core` の jest（`npm test` / `npx jest <file>`）は、セットアップ時に ESM 化された `node-fetch` を `require` できず、どのテストファイルも起動前に失敗する。そのため、新規および変更箇所のテストは vitest で行う。

## 詳細

- **失敗箇所**: `core/test/jest.setup-after-env.js` の `import fetch, { Request, Response } from "node-fetch"`。
- **エラー内容**: `Test suite failed to run: Must use import to load ES Module: core/node_modules/node-fetch/src/index.js`（ERR_REQUIRE_ESM）が全スイートで発生する。
- **原因**: Node 26 (v26.2.0) と `node-fetch` v3 系（ESM 版）の組み合わせによるもの。jest の `transformIgnorePatterns` が `node_modules` を除外しているため、変換が行われない。これはコードやテストの変更とは無関係な、既存基盤の問題である。
- **影響**: `core/util/processTerminalStates.test.ts` など、`*.test.ts` の jest テストは実行不可能な死蔵状態にある（修正済みであっても検証不能）。新規テストは vitest 準拠の `.vitest.ts` に記述する。

## 回避方法

- **単発実行**: `cd continue/core; npx vitest run <path/to/file.vitest.ts>`
- **テストの追加**: `*.vitest.ts` 形式で作成する（vitest + fake timers / mock spawn パターンについては `runTerminalCommand.timeout.vitest.ts` を参照）。
- **根本修正**: `jest.setup-after-env` の `node-fetch` インポートを削除するか、jest を ESM モード化する必要がある（未着手）。
