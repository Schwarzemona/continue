---
name: Prettierはルートのignore指定のみ読みネストgitignoreが効かない
copyright: © 2026 Schwarzemona All rights reserved.
---

# Prettierはルートのignore指定のみ読みネストgitignoreが効かない

## 事実

- ルートの `npm run format:check`（`npx prettier --check .` 系）は、無視リストを **1 枚だけ**読む。`--ignore-path` で指定したファイル、または実行ディレクトリの `.prettierignore` のみ有効で、サブディレクトリにネストされた `.gitignore` は効かない。
- そのため各ディレクトリの `.gitignore` で無視されている生成物が、ルート check で誤検知される。実際に踏んだ 3 件:
  - `core/test/.continue-test/index/globalContext.json`
  - `extensions/vscode/config-yaml-schema.json`
  - `packages/config-yaml/schema/config-yaml-schema.json`
- 対策はルートの `.prettierignore` へ明示追加する（2026-12-22 に追加済み）。

## 影響

- 新しい生成物をサブディレクトリに置くたびに、`.gitignore` だけでは `format:check` が赤くなる。生成物を追加したら `.prettierignore` にも一行足す運用が必要。
- 各ディレクトリ内の `npm run format` 系は自分の `.gitignore` を使う為、ルートだけ失敗する「局所は緑・ルートは赤」の状態が起きる。

## 関連

- テーマ `2026-12-14-技術レビュー高優先A以降`（中優先 B-3 で発見・修正）
