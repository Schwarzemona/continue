---
name: 会話要約はsystemに合成せずuserメッセージとして挿入する
copyright: © 2026 Schwarzemona All rights reserved.
---

# 会話要約はsystemに合成せずuserメッセージとして挿入する

## 事実

- 圧縮で生成された `conversationSummary` をモデルへ送信する形を決めるのは GUI 側の `gui/src/redux/util/constructMessages.ts` である。core 側 (`core/util/conversationCompaction.ts`) は要約生成と、再圧縮時に既存要約を入力へ戻す処理のみ担当する。
- 要約はシステムメッセージ末尾への合成ではなく、user メッセージとして挿入する。文言は core の再圧縮時と同一で `{要約}\n\nこれまでの会話の要約です。`。
- 挿入位置はシステムメッセージの直後（圧縮範囲の先頭）。`msgs` への挿入順は「先に要約を unshift → 最後に system を unshift」で `[system, 要約user, ...履歴]` の順序を担保する。

## 影響

- ルール適用判定 (`lastUserOrToolMsg` / `lastUserMsgIndex`) は要約挿入前に計算されるため、要約の user 化はルール適用へ影響しない。
- `appliedRuleIndex` は full history 基準のオフセット計算であり、挿入された要約メッセージの数は参照しない。テストの `messages.length` 期待値のみ +1 される。

関連: ADR 081 `081-conversation-summary-injected-as-user-message.md`、ナレッジ `2026-12-03-要約生成は固定systemメッセージ付きでchatモデルに渡される.md`
