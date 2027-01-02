---
name: LLMログコンソールはtool call deltaを表示層で1アイテムへ統合する
copyright: © 2026 Schwarzemona All rights reserved.
---

# LLMログコンソールはtool call deltaを表示層で1アイテムへ統合する

## ログの記録と表示の分離

- Coreの `processChatChunk`(`core/llm/index.ts`)はストリーミングの各chunkを
  `kind: "message"` アイテムとしてそのままLLMログに記録する。tool call deltaも
  deltaごとに個別の `message` として残る(生データ保持が目的)。
- LLMログコンソール(`gui/src/components/console/`)は記録された生アイテムを
  そのまま描画するため、放置するとtool call deltaごとに
  「ツール呼び出し: {...}」の `<pre>` ブロックが量産される。
  テキストdeltaは `<span>` の連続描画のため分断が目立たない。
- 統合はデータ層 `gui/src/hooks/useLLMLog.ts` の `appendItemsToLLMLog` で行う。
  条件は「同一interaction内・直前アイテムが `message`・同一ロール・双方に
  tool callが含まれる」。ロール違いやtool callなしメッセージへの統合はしない。

## 統合の仕組み

- deltaマージは `gui/src/util/toolCallState.ts` の `mergeToolCallDeltas(existing, incoming)`。
  id付きdeltaはidで既存tool callへ対応づけ、idなしdeltaは最新のtool callへ連結する
  (OpenAI形式の慣習)。会話画面の `sessionSlice.applyToolCallDelta` と同じ対応づけで、
  段階的name/argsマージや完成済みJSONの保護は `addToolCallDeltaToState` を再利用。
- 統合後のアイテムの `timestamp` は最初のdelta時点のまま据え置く。
  `useLLMSummary` の初トークン時刻(toFirstToken)などの集計が壊れないようにするため。
- 統合は最後のアイテムを新しいオブジェクトへ差し替える(copy-on-write)。
  そのため `copyInteractionForMutation` は常に最終result groupをコピーする
  (満杯グループ=32件内での差し替えでも古いstateを破壊しない)。
- `ResultGroup` のキーは `timestamp-index` で、アイテム差し替え時はオブジェクト
  同一性が変わるためmemo化された `Result` でも正しく再描画される。

## テスト

- `appendItemsToLLMLog` は純関数なのでフック経由せず直接ユニットテストできる
  (`gui/src/hooks/useLLMLog.test.ts`)。満杯グループ内の統合や古いlogの非破壊も
  回帰テストで固定している。
