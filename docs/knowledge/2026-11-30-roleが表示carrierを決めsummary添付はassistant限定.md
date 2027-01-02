---
name: ChatHistoryItem の role が表示 carrier を決めるため summary の添付位置は assistant 限定
copyright: © 2026 Schwarzemona All rights reserved.
---

# ChatHistoryItem の role が表示 carrier を決めるため summary の添付位置は assistant 限定

> **置き換え済み（2026-12-03）**: role 制限は ADR 036 で撤廃され、`ConversationSummary` は全 role の history 項目に描画される。本 knowledge の手順コード（assistant 限定 predicate）も古い。有効なのは「直後が tool だと tool 出力が二重喪失する」「role 前提が暗黙化しやすい」「不可視でも constructMessages により圧縮自体は効いている」の部分のみ。

## 事実

- `gui/src/pages/gui/Chat.tsx` の `renderChatHistoryItem` は role で描画先を決める
  - `assistant` → `StepContainer`（`latestSummaryIndex` を渡し、内部で conversationSummary を描画）
  - `tool` → `null`（tool result は assistant の `toolCallStates` 経由で `ToolCallDiv` として出る）
  - `user` → `ContinueInputBox`
- `conversationSummary` も `compactionLoading`（`Record<number, boolean>`）も、**assistant item の index に添付されて初めて視界に入る**。tool index に添付すると box は描画されず、要約も画面に出ない
- 機能面は壊れない。`prompt/constructMessages.ts` は index に関係なく `conversationSummary` を拾って system プロンプトへ注入するため、**不可視でも圧縮は効いている**（混乱しやすい）
- cutoff に選ばれた item は summary carrier であり、compile 時に対象会話として除外される。したがって **cutoff の直後が tool** だと、その tool の parent assistant が除外され orphan tool result が会話に残る

## 手順・パターン

- history の index に何らかの状態（summary・loading・注釈）を添付する code は、**「その index に carrier が存在するか」**を必ず検証する。role 前提が暗黙にならないよう predicate を書く
  ```ts
  function isSelectableCutoff(
    history: ChatHistoryItem[],
    index: number,
  ): boolean {
    return (
      history[index]?.message.role === "assistant" &&
      history[index + 1]?.message.role !== "tool"
    );
  }
  ```
- 予算計算で落ちた境界が tool/user の場合、**前へ寄せると進行中の assistant+tool 連鎖を分断**する（直後に orphan tool が残る）。**後ろへ戻す**のが正しい
- cutoff を動かすと保護末尾の実際トークンが増えるため、圧縮利得の判定（`MIN_USEFUL_COMPACT_RATIO`）は境界ループ途中の値でなく**cutoff 確定後の累積**で行う
- history を作るテスト helper は user/assistant 交互にする（user 専用だと carrier 条件で全件スキップになり、テストが空虚に通る）

## 副次知見

- 表示 layer の制約が cutoff 選択 layer に漏れる構造になっている。summary を「message item に添付された値」でなく**独立した carrier 概念**にすれば解消できるが、現段階では未採用（手動圧縮の `ResponseActions` は元々 assistant 位置のみで、同じ前提を共有している）
- 修正前に tool 位置へ保存された既存 session の summary は、これからも box として表示されない（migration は入れていない）。不要なら `useDeleteCompaction`（ゴミ箱アイコン）で削除して再圧縮を待つ

関連: ADR 028 `028-auto-compaction-cutoff-is-visible-assistant-step.md`
