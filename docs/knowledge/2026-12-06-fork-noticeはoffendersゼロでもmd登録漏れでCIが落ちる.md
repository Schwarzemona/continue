---
name: fork noticeはoffendersゼロでもmd登録漏れでCIが落ちる
copyright: © 2026 Schwarzemona All rights reserved.
---

# fork noticeはoffendersゼロでもmd登録漏れでCIが落ちる

2026-12-06 実測（CI `fork-notice-check` 失敗、ローカル再現 `884ebe20e` / `5f17f4638`）。

## 事実

- `fork-notice-check` は独立2ステップで構成される（ADR 045）。**マーカー検査が `checked=N offenders=0` で通過しても、md 鮮度検査で単独に失敗する**
  - step1: `npm run fork:notice:check` → offenders が0なら成功
  - step2: `npm run fork:notice:md` → `git diff --exit-code FORK_CHANGES.md`
- CI の dry-run 行（`base=... targets=... written=0 already=529 noncommentable=90 excluded=6 added=.. modified=.. deleted=..`）で `written=0 already>0` ならば**マーカー側は健全**。失敗原因は md 側の陳腐化だと即判別できる
- CI が生成した `FORK_CHANGES.md` には差分が残るだけで、**自動コミットも自動 push もされない**。変更一覧へ新規ファイルを載せるには、変更者がローカルで `npm run fork:notice:md` を実行して生成物をコミットする必要がある（AGENTS.md に反映済み、2026-12-06）
- ローカル再現では再生成後 `git status --short` に `M FORK_CHANGES.md` だけが出る。ファイル1行の追加でも差分は必ず現れる
- 新規ファイルへは新規作成時に自分でマーカーを入れておけば `npm run fork:notice` は `written=0 already=N` となり既存マーカーは保持される。すなわち「apply 実行＝0件」は正常であり、マーカー漏れを示さない

## 手順・パターン

- 新規ファイル追加・リネームを含むコミットでは、同じ PR 内で `npm run fork:notice:md` を実行し `FORK_CHANGES.md` の更新をコミットに含める。マーカーと md は1コミットにまとめても分離コミットでも可（CI は HEAD の内容のみ見る）
- 生成物なので手編集はしない。差分が2行のパス追加だけなら `git add FORK_CHANGES.md` のみで staging する
- 失敗時の切り分け手順:
  1. CI ログの dry-run 行で `written` と `already` を読む（0/N ならマーカーok）
  2. `npm run fork:notice:check` で `offenders` を確認（0 なら step2 が原因）
  3. `npm run fork:notice:md` → `git diff -- FORK_CHANGES.md` で欠落パスを特定してコミット

関連: ADR 045、ADR 035、ナレッジ `2026-12-05-fork-noticeのmd生成はdry-runでも書かれ基準点SHA行で陳腐化を検出する.md`
