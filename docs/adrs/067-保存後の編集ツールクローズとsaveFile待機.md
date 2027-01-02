---
name: ADR 067 - 編集ツールの完了closedは保存後にのみ送り保存完了を待つ
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 067 - 編集ツールの完了closedは保存後にのみ送り保存完了を待つ

## 状態

受理済み（2026-12-18）。ADR 044 の closed 依存に関する懸念（「apply が永遠に閉じない／早すぎる closed」）への補完。

## 背景

ADR 044 で編集ツールの直列化ロックは apply 状態 `closed` で解放する設計とした。しかし実運用で次の不具合が出た。

1. accept 経路で `handler.clear()` が保存前に "closed" を送り、GUI が早期にロック解放してターンが進む。修正でこれをスキップしたが、`continue.acceptDiff` → `processDiff` は toolCallId を渡さず、`processDiff` 末尾の "closed" に toolCallId が乗らずロックが永久保持され並行編集がハングした。
2. 同一ファイルで編集が連続すると、handler 差し替え時の `clear(false)`（skip 指定なし）が保存前に toolCallId 付き "closed" を送出し、まだ保存される前に次編集へ移った。
3. `ideUtils.saveFile` が `editor.document.save()`（Thenable）を await せず、format-on-save を含む保存完了を待たずに "closed" → ターン進行していた。
4. 自動承認でも "done" 状態の accept/reject ボタンが保存待ちの間表示された。

## 決定

- 編集ツールのロックを解放する "closed" は **ファイル保存完了後の1回のみ**に統一する。accept 時の `handler.clear()`、および handler 差し替え（`createVerticalDiffHandler` / `streamDiffLines` / `streamEdit` の `clear(false)`）は `skipStatusUpdate=true` で "closed" を送らない。
- `processDiff` は clear 前（handler 生存中）に `getToolCallIdForFile`（`getStreamIdForFile` と対）で toolCallId を復元し、保存後 "closed" に載せる。プロトコルメッセージは増やさない。
- reject は従来どおり `clear()` 側の "closed"（toolCallId 付き）で解放する。
- `ideUtils.saveFile` を `async` 化し `Promise.resolve(editor.document.save())` を `Promise.all` で await し、保存（フォーマッタ込み）完了まで待機する。
- `ApplyActions` の "done" 分岐は `disableManualApply` が true（編集ツール）のとき accept/reject ボタンを出さず「適用中」表示にする。

## 影響

- プラス: 保存完了前に次編集が走る・ターンが進む事故が解消。stale 読み取りと lost update を防止。
- プラス: 自動承認で不要な手動ボタンが出ない。autoformat diff 検出も post-save がフォーマッタ後内容になり正確化。
- プラス: プロトコル変更なしで toolCallId を復元でき 044 の設計を維持。
- マイナス: 解放が依然として "closed" 単一点に依存するため、保存後 "closed" を送らない経路（streamId なし等）があると後続編集が停止しうる。reject / cancel 経路で救済される。
- マイナス: 保存が重い環境ではターン進行がその分遅延する（正しく待機するため体感上待つ）。
