---
name: git-diffはuntrackedを見ず対象件数が実行時期で変わる
copyright: © 2026 Schwarzemona All rights reserved.
---

# git-diff は untracked ファイルを見ず、対象件数が実行時期で変わる

## 事実

- `git diff <base> HEAD` は **HEAD に含まれるファイルのみを対象とする**。追跡前（untracked）の新規ファイルは差分に現れない。
- そのため、スクリプト自身や新規ドキュメントを対象に含む集合演算を行うと、**commit の前後で件数が変化する**。実測では `scripts/fork-notice.mjs` のコミットを挟んで通知対象が 553 → 554 件へ増加した（offender は 0 件であり、数値のみが増加）。
- `git ls-files`（revert 対象の列挙）は index ベースであるため、`git diff HEAD` ベースの集合とは一致しない。両者を同一集合として扱う処理は不整合を起こす。

## 手順・パターン

- 生成された一覧や件数を確認するときは、**必ず commit 後の HEAD 基準で再生成**してから値を信用する。
- スクリプトのサマリには差分内訳（`added=` / `modified=` / `deleted=` / `excluded=`）を出力させ、件数の増減が「追跡状態の変化」によるものか「実際の変更」によるものかを切り分けられるようにする。
- 一覧用集合と書き込み対象集合を分離する（例: 一覧 = added + modified + renamed、書き込み = modified + renamed 等）。用途を 1 つの配列で共用すると、書き込まない対象を除外した際に一覧まで縮小してしまう。
- 自己参照の検証は `git grep -c "<マーカー文言>" -- <スクリプト自身のパス>` を実行し、該当件数が 0 になることを確認する。

関連: ADR 035、ナレッジ `2026-12-03-上流取り込み点はupstreamミラーとのmerge-baseで特定する.md`
