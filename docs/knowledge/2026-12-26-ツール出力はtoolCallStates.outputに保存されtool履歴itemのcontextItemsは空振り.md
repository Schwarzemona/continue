---
name: ツール出力はtoolCallStates.outputに保存されtool履歴itemのcontextItemsは空振り
copyright: © 2026 Schwarzemona All rights reserved.
---

# ツール出力はtoolCallStates.outputに保存されtool履歴itemのcontextItemsは空振り

## 事実

- ツール実行後の `ContextItem[]` が保存されるのは **assistant 履歴アイテムの
  `toolCallStates[].output`**（`updateToolCallOutput` が書き込む）。
- `updateToolCallOutput` 内の `findChatHistoryItemByToolCallId` による role "tool"
  アイテムへの `contextItems` 代入は、該当アイテムが**後から**作られるため空振り
  （実質デッドコード）。role "tool" の ChatMessage は `streamResponseAfterToolCall` が
  `renderContextItems(output)` の**文字列のみ**で作成し、contextItems は載らない。
- したがって履歴からツール由来のファイル uri を拾うには
  `item.toolCallStates?.flatMap(tc => tc.output ?? [])` が必要
  （`getContextItemsFromHistory` の第3ソース `pastToolOutputItems` として実装済み）。

## 影響

- FilenameLink/SymbolLink のプール（rif 収集）とセッション読込時の
  `updateFileSymbolsFromHistory`、ツール出力トリガ（ParallelListeners の
  `toolOutputCount`）はすべて `toolCallStates[].output` ベースで正しく機能する。
- 検証テストは role "tool" に contextItems が載る合成構造ではなく、
  assistant + toolCallStates の**実経路構造**で書くこと（合成構造では実態を検証できない）。
