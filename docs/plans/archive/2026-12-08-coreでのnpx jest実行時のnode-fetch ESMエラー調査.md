---
name: coreでのnpx jest実行時のnode-fetch ESMエラー調査
copyright: © 2026 Schwarzemona All rights reserved.
---

# coreでのnpx jest実行時のnode-fetch ESMエラー調査

## テーマの目的

`core/` で `npx jest` を直接実行したときに `test/jest.setup-after-env.js` の `node-fetch` インポートで発生する ESM/CommonJS 変換エラーの原因を特定し、正しい実行方法を確立する。

## テーマのコンテキスト

- core は `"type": "module"` の ESM パッケージで、`jest.config.js` は `ts-jest/presets/default-esm` + `extensionsToTreatAsEsm: [".ts"]` を使用。
- `package.json` の `test` スクリプトは `cross-env NODE_OPTIONS=--experimental-vm-modules jest`。
- `node-fetch@3` は ESM のみのパッケージ。

## テーマの作業計画

1. `npx jest` 直接実行でエラーを再現する。
2. `NODE_OPTIONS=--experimental-vm-modules` 付与で成功することを比較検証する。
3. 原因を特定して ユーザーに報告する。

## テーマでの問題

`npx jest util/ranges.test.ts` 実行時:

```
Must use import to load ES Module: core/node_modules/node-fetch/src/index.js
The file contains ESM syntax (import/export) that could not be executed as CommonJS.
  at Object.<anonymous> (test/jest.setup-after-env.js:4:1)
```

## 問題に対し試行したこと

- `npx jest util/ranges.test.ts`（環境変なし）→ 終了コード1で再現。
- `$env:NODE_OPTIONS="--experimental-vm-modules"; npx jest util/ranges.test.ts` → 全テスト成功（21 passed / 11 skipped）。
- Node v26.13.1、Jest 30.5.2 を確認。

## このテーマで分かった情報

- 根本原因は `npx jest` に `NODE_OPTIONS=--experimental-vm-modules` が設定されないこと。Jest の ESM サポートはこの Node フラグが必須で、ないと Jest ランタイムが CJS の `require` 経路にフォールバックし、ESM 専用の `node-fetch@3` を読み込めずに失敗する。
- `npm test` は cross-env でこのフラグを設定するため成功する。`npm test -- <pattern>` で単一テストも実行可能。
- 環境変数を自分で設定すれば `npx jest` でも動作することを確認。

## このテーマで新しく決めたこと

- core の Jest テストは `npm test`（または環境変数付与済みの `npx jest`）で実行する。プロジェクトガイドの「npx jestでは実行できない」の根拠が確認できた。
