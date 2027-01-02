---
name: fork noticeのmdはdry-runでも書かれ基準点SHA行で陳腐化をCI検出する
copyright: © 2026 Schwarzemona All rights reserved.
---

# fork noticeのmdはdry-runでも書かれ基準点SHA行で陳腐化をCI検出する

## 事実

- `--write-md --dry-run`（`npm run fork:notice:md`）は **dry-run でも FORK_CHANGES.md を書く**。dry-run が飛ばすのはマーカー書き込み（`written`）のみ
- 生成部には「基準点: `<SHA>`（`origin/main` との共通祖先）」行が含まれる。上流マージで merge-base が変われば再生成は必ず差分を出すため、`git diff --exit-code FORK_CHANGES.md` だけで md の陳腐化を検出できる（追加のバージョン管理機構は不要）
- 生成は決定論的。同一 HEAD・同一基準点なら Windows ローカルと ubuntu CI で逐一致（ソートは `localeCompare` だがパスが ASCII 中心で環境差なし。実測で差分ゼロ）
- CI で `git merge-base HEAD origin/main` を解決するには `actions/checkout` の `fetch-depth: 0` が必須。既定の shallow fetch では `origin/main` が存在せず、pin された fallback（古いコミット）に落ち、shallow 履歴で diff が壊れるか誤基準になる。PR イベントでは HEAD が `refs/pull/N/merge` の merge commit になるが、fetch-depth: 0 であれば merge-base はそのまま機能する
- `.yaml` は `COMMENT_STYLE` に含まれずマーカー対象外（`--check` の `targets` に入らない）。変更一覧側で通知される

## 手順・パターン

- md 鮮度検査は 2手で構成する: `npm run fork:notice:md` → `git diff --exit-code FORK_CHANGES.md`
- node 内蔵モジュールのみのスクリプトの CI ジョブは `checkout` + `setup-node` だけで良く、`npm ci` 不要（数秒で終わる軽量ジョブにできる）
- required 化は `require-all-checks-to-pass` の `needs` へ1行追加する。無条件ジョブは alls-green の skipped 問題（ADR 034）に掛からない

関連: ADR 035・ADR 045、テーマ `archive/2026-12-05-CIライセンス通知整合チェック.md`、ナレッジ `2026-12-03-上流取り込み点はupstreamミラーとのmerge-baseで特定する.md`
