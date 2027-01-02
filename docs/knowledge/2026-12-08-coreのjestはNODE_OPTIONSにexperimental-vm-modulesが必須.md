---
name: coreのjestはNODE_OPTIONSにexperimental-vm-modulesが必須
copyright: © 2026 Schwarzemona All rights reserved.
---

# coreのjestはNODE_OPTIONSにexperimental-vm-modulesが必須

## 事実

- `core/` は `"type": "module"` + `ts-jest/presets/default-esm` の ESM 構成で、Jest の ESM 実行には Node の `--experimental-vm-modules` フラグが必須。
- このフラグなしで `npx jest` を直接実行すると、Jest ランタイムが CJS の `require` 経路にフォールバックし、ESM 専用の `node-fetch@3` を読めずに全スイートが起動前に失敗する。失敗箇所は `core/test/jest.setup-after-env.js` の `import fetch from "node-fetch"`（4行目）で、エラーは `Must use import to load ES Module: core/node_modules/node-fetch/src/index.js`。
- `package.json` の `test` スクリプト（`cross-env NODE_OPTIONS=--experimental-vm-modules jest`）はこのフラグを設定するため成功する。2026-12-08 時点で Node v26.13.1 + Jest 30.5.2 の `npm test` 経路は動作確認済み。

## 手順

- core の jest テスト単発実行は `npm test -- <pattern>`（cross-env の環境を継承できる）。
- `npx jest` を使いたい場合は先に `$env:NODE_OPTIONS="--experimental-vm-modules"` を設定する（PowerShell）。

## 訂正・関連

- 旧ナレッジ `2026-11-25-coreのjestスイート実行不可とvitestでテストする.md` の「jestは実行不可」は 2026-12-08 時点で陳腐化。原因は Node 26 自体ではなくフラグ未設定であり、`npm test` 経由では実行可能。
- ランナー分担の詳細は `2026-12-01-このforkのテストランナー分担とWindowsで元々失敗するテスト.md` 参照。
