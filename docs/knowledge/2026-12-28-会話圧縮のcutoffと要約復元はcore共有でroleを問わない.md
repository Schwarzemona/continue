---
name: 会話圧縮のcutoffと要約復元はcore共有でroleを問わない
copyright: © 2026 Schwarzemona All rights reserved.
---

# 会話圧縮のcutoffと要約復元はcore共有でroleを問わない

GUI と CLI で共通の圧縮仕様（2026-12-28、ADR 097 で統一）。cutoff 規則は `core/util/compactionCutoff.ts` に 1 本で、`gui/src/redux/thunks/{autoCompaction,streamNormalInput}.ts`・`gui/src/redux/util/constructMessages.ts`・`extensions/cli/src/compaction.ts` が同じ関数を使う。

## cutoff 規則（`selectCompactionCutoffIndex`）

- 末尾予算 = `0.25 * availableTokens` から**新しい方**（末尾側）へ探索し、選択可能位置で止まる。後ろに境界がなければ古い方へ退路探索（ADR 031）。
- 選択可能条件（`isSelectableCutoff`）は role を問わない 2 条件のみ: 末尾項目でない（`index < length - 1`）／**直後が tool でない**。tool 直後が禁じられる理由は、cutoff が親 assistant になると tool 出力の親が compile 時に除外され、出力が要約にも context にも残らず失われるため。
- cutoff 確定後に「保持末尾の実トークン / 全体」が `MIN_USEFUL_COMPACT_RATIO`（0.6）未満なら `-1`（圧縮中止）。
- 前回 summary の index から `MIN_ITEMS_BETWEEN_SUMMARY_AND_CUTOFF`（4）未満しか離れない場合も `-1`（進みなしの再圧縮を防ぐ）。
- `availableTokens = contextLength - min(MAX_COUNTING_SAFETY_BUFFER=1000, contextLength*0.02) - MIN_RESPONSE_TOKENS(1000)`。発動は `countTotalInputTokens` が `AUTO_COMPACT_THRESHOLD(0.9) * availableTokens` 以上。
- 手動圧縮（`/compact`・GUI メニュー）は `selectManualCompactionCutoffIndex`。index が無いため末尾 1 項目が送信に残る位置（`length - 2` 開始、tool 直後は前へ）から選ぶ。選択不能なら `-1`。

## 送信時の履歴ビュー（`getLlmHistory`）

- 最新 summary（`findLatestSummaryIndex`、`findLastIndex` で見つける 1 件。戻り値は `number | undefined`）より後ろの項目のみ。summary が空文字/空白のみなら履歴をそのまま返す。
- 先頭には `history[0].message.role === "system"` の項目（保持され続けてきた system プロンプト）と、`formatConversationSummaryMessage(summary)`（`${summary}\n\nこれまでの会話の要約です。`）を role "user" として合成。core `compactConversation` の再圧縮入力と同じ文言・role（ADR 081）。
- cutoff 自体の項目はビューへ含まれない（summary を carrier として除く）。tool 項目は `constructMessages` / core 側で除かれ、tool 出力は `toolCallStates` が添付された assistant 項目から復元する。
- cutoff より古い項目は**削除されない**。保存履歴・TUI/GUI のスクロール・`/undo` には残り、送信対象から外れるだけ。

## CLI 側の実装点

- 送信直前のビュー適用は `extensions/cli/src/stream/streamChatResponse.ts` の `processStreamingResponse` 冒頭 1 箇所（通常 / headless `-p` / `cn serve` が共通入口）。呼び出し側は compactionIndex を渡さない。
- 圧縮結果は `CompactionResult { history, compactionIndex, summary }`（cutoff 項目へ `conversationSummary` を添付した全履歴）。`ChatHistoryService.compact(newHistory, compactionIndex)` が履歴と cutoff index を併存で保持し、`getHistoryForLLM()` は index 引数を持たず core `getLlmHistory` へ委譲する（state の `compactionIndex` は `findLatestSummaryIndex(history) ?? null` の導出）。
- `shouldAutoCompact({ chatHistory, model, systemMessage?, tools? })`（`extensions/cli/src/compaction.ts`）は `getLlmHistory` 適用後の履歴を `countTotalInputTokens` で数え、`AUTO_COMPACT_THRESHOLD * availableTokensForCompaction(contextLimit)` 以上で発動する。cutoff 前は数えない。`context_length` が安全バッファ＋出力予約以下の場合は throw。
- 無効化は `--no-auto-compact`（`addCommonOptions` → `flagProcessor.autoCompactEnabled` → `util/autoCompactionFlag.ts` のモジュール状態）。headless・serve・chat の全経路で効き、TUI の slash コマンドは無い。
- TUI は `conversationSummary` を持つ history 項目を灰色の水平区分線としてのみ描く（`ui/components/MemoizedMessage.tsx` の `borderStyle="single"`、上下のみ）。要約本文のボックスや減光（opacity-35）は GUI 側の実装（ADR 074）。
- 圧縮の LLM 呼び出しは `processStreamingResponse({ systemMessage: COMPACTION_SYSTEM_PROMPT, tools: undefined, isHeadless: true, callbacks: { onContent } })`。要約依頼プロンプトは core `conversationCompaction.ts` の `COMPACTION_USER_PROMPT`（日本語、三人称・箇条書き）を共用。
