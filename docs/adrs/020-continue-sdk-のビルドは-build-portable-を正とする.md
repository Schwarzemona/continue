# ADR 020: continue-sdk のビルドは build:portable を正とする

## 状態

受理済み（2026-11-27）。

## 背景

`packages/continue-sdk/typescript` のビルドは `build.sh`（bash）に依存しており、Windows の npm スクリプト経由では spawn 自体が失敗した。依存インストールも `prepare`/`prepublishOnly` が bash を呼ぶため、`npm install` が失敗する（ナレッジ `2026-11-27-Windowsでのnpm系操作はignore-scriptsと明示手順が必須.md`）。

## 決定

- `package.json` の `build:portable`（`npm --prefix api install && npm --prefix api run build && tsc && node ./scripts/postbuild.mjs`）を**公式手順**とする。bash 版 `build`（`bash ./build.sh`）は他ツール互換のため維持するが参照しない。
- `extensions/cli` の `build:local-deps` スクリプトに SDK の portable 手順を組み込み、openai-adapters → core → sdk → cli の順で deps をビルドする。
- 依存インストールは常に `--ignore-scripts` を使う（prepare 系は走らせない）。

## 影響

- プラス: bash の無い環境（Windows 標準）で SDK が再現可能にビルドできる。コールドスタート（dist 削除後）検証済み。CI の ubuntu でも同じ手順で動く。
- マイナス: `build.sh` と `build:portable` の二重管理。手順が変われば両方に反映しないと古くなる。
- 関連: ADR 019（postbuild.mjs の役割）、テーマアーカイブ `2026-11-27-CLIサルベージとSDK移植ビルド.md`。
