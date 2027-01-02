---
name: 会話圧縮はcore共有のcutoff規則で履歴保持方式へ統一する
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 097: 会話圧縮はcore共有のcutoff規則で履歴保持方式へ統一する

## 状態

受理済み（2026-12-28）。コミット `09b3597ab`。CLI の自動圧縮・手動圧縮の挙動を差し替える。GUI 側の設定 `experimental.autoCompactConversation`（既定 true）は不変で、CLI には新フラグ `--no-auto-compact` を置く（config.yaml へ experimental 枠の追加はしない）。

## 背景

会話圧縮（context 上限超過前の要約）に、フォーク内では 2 種類の実装が存在した。

| 観点         | GUI（`gui/src/util/compactionCutoff.ts` + `autoCompaction.ts`）                                      | CLI（`extensions/cli/src/compaction.ts`・変更前）                                                              |
| ------------ | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 履歴の扱い   | **保持**。cutoff 項目へ `conversationSummary` を添付し、`getLlmHistory` が cutoff より後ろだけを採用 | **置換**。`history.slice(compactionIndex + 1)` だけの新履歴へ張り替え、要約は `contentText` の文字列として保存 |
| 要約の送信形 | cutoff の直前に user 項目として復元（ADR 081）                                                       | assistant 項目 1 件として復元                                                                                  |
| cutoff 選択  | 末尾予算 25% から新しい方へ探索、直後が tool の位置と末尾項目を避ける（ADR 036 の規則）              | 無し（全件を要約し、末尾 2 件を保持するのみ）                                                                  |
| 閾値         | `AUTO_COMPACT_THRESHOLD = 0.9`、`core/util/countTokens` の入力計数                                   | 0.9 相当の CLI 独自計算（`AUTO_COMPACT_BUFFER_CAP` / `AUTO_COMPACT_BUFFER_RATIO`）で context 計数も独自        |
| 比較対象     | cutoff 適用後の送信履歴                                                                              | cutoff 前の全履歴                                                                                              |
| UI 表示      | cutoff 位置に区切り線＋要約ボックス                                                                  | 「以前の会話を圧縮」行のみ                                                                                     |
| 無効化       | `config.experimental?.autoCompactConversation`（既定 true、GUI 設定 UI あり）                        | 無し                                                                                                           |

CLI の置換方式は要約範囲が全履歴に及んで再圧縮のコストが大きく、cutoff 前後で context 計数が食い違い、GUI で実証済みの cutoff 規則（ADR 028 → 031 → 036 で練った挙動）が効かない。また 0.9 閾値が 2 か所、要約文言が 3 か所（GUI `constructMessages.ts` / core `conversationCompaction.ts` / CLI）に重複していた。

## 決定

1. **cutoff 規則を core へ移して共用する**。新規 `core/util/compactionCutoff.ts` に `AUTO_COMPACT_THRESHOLD` / `availableTokensForCompaction` / `findLatestSummaryIndex` / `selectCompactionCutoffIndex` / `selectManualCompactionCutoffIndex` / `getLlmHistory` を置き、GUI は `gui/src/util/compactionCutoff.ts`（および同名テスト）を削除して import を差し替える。GUI の挙動は変更しない。
   - `isSelectableCutoff`（cutoff に選べる位置）の規則は ADR 028 → 031 → 036 で決まったまま**変更しない**（末尾予算の目処から新しい方へ探索し、直後が tool の位置と末尾項目を避ける。GUI で実証済みの動作をそのまま共用する）:

     ```ts
     function isSelectableCutoff(
       history: ChatHistoryItem[],
       index: number,
     ): boolean {
       return (
         history[index] !== undefined &&
         index < history.length - 1 &&
         history[index + 1]?.message.role !== "tool"
       );
     }
     ```

2. **CLI の圧縮は履歴保持方式へ切り替える**。`compactChatHistory` は `CompactionResult { history, compactionIndex, summary }` を返し、cutoff 項目へ `conversationSummary` を添付した完全な履歴を返す（cutoff が選択できない場合は throw）。`--compact` の cutoff は `selectManualCompactionCutoffIndex(history)`（末尾 2 項目を要約対象に含めない）。
   - 復元される要約は user 項目で、文言は core の `formatConversationSummaryMessage(summary)`（`${summary}\n\nこれまでの会話の要約です。`）で GUI と同一。
   - CLI の TUI は `conversationSummary` 項目を既存の「以前の会話を圧縮」区切り線として描画する（新規 component を増やさない）。
3. **CLI へ送信する履歴は `processStreamingResponse` の入口で `getLlmHistory` を適用する**。3 経路の送信（通常 / headless / serve・IDE プロトコル）が同一入口を共有するため、1 箇所で全モードに効く。
4. **閾値・利用可能 token は core を唯一の定義元にする**。CLI の `shouldAutoCompact` は `countTotalInputTokens({ chatHistory: getLlmHistory(history), systemMessage, tools, model })` と `AUTO_COMPACT_THRESHOLD * availableTokensForCompaction(contextLength)` を比較する。比較対象は cutoff 適用後の送信履歴（cutoff 前の項目は数えない）。CLI 独自の `AUTO_COMPACT_BUFFER_CAP` / `AUTO_COMPACT_BUFFER_RATIO` と `getHistoryForLLM` は削除。
5. **再圧縮の要約範囲は cutoff が決める**。cutoff 前の最新 summary の翌項目〜cutoff を要約入力へ渡す（cutoff 前へ summary が無ければ範囲全体）。summary 自体は送信時に user 項目として復元されるため、古い要約を再送して二度要約することはない。
6. **無効化フラグは `--no-auto-compact`**。`addCommonOptions` へ追加し、`flagProcessor` が `autoCompactEnabled` を導出、`util/autoCompactionFlag.ts` のモジュールフラグ（既定 true）へ反映する。headless（`cn -p`）・`cn serve`・TUI の 3 経路が `flagProcessor` を共通経由するため、1 箇所の追加で全モードに効く。TUI の slash コマンドは増やさない。
7. **圧縮 LLM 呼び出しは既存ストリーミング基盤を使う**。`processStreamingResponse({ systemMessage: COMPACTION_SYSTEM_PROMPT, tools: undefined, isHeadless: true, callbacks: content のみ })` を使い、`core/util/conversationCompaction.ts` の `COMPACTION_SYSTEM_PROMPT` / `COMPACTION_USER_PROMPT` を export して共用する。中断 signal を透過し、中断時は要約を添付せず no-op（既存送信を継続）。

## 影響

- プラス:
  - CLI でも履歴が保持され、会話を続けながら何度でも圧縮できる。cutoff より後ろの step が verbatim で残り、手動 `/compact` と `--compact` の感覚が GUI と一致する
  - 閾値 0.9 と context 計数が GUI と同一ロジックになり、CLI の `context_usage` 表示・context 率バー・自動圧縮の判定が同じ基準で揃う
  - 圧縮対象が「前回 summary の翌〜cutoff」に限定され、再圧縮コストが範囲固定になる
  - 日本語要約プロンプトが 1 本になり、CLI 独自文言の divergence が消える
  - 送信履歴の単一適用点（`processStreamingResponse` 冒頭）により、cutoff 前の項目が API へ送られる経路が構造的に無くなる
- マイナス:
  - 会話履歴が画面に残り続けるため、TUI のスクロール距離は伸びる（CLI の境界表示は区分線のみで、要約本文ボックスと減光は GUI 側にある）
  - 圧縮 LLM 呼び出しが `processStreamingResponse` 経由になり、`streamChatResponse` の import 循環へ依存する（テストは `vi.mock("./stream/streamChatResponse.js")` でモックする形になった）
  - 送信履歴が変わるため、会話途中の session で context 率の表示値が変化する（cutoff 前を数えなくなるぶん小さくなる）
  - 圧縮中に生成系 callback が発火しないため、TUI の「圧縮中」表示は既存の `streamStatus === "compacting"` のみに依存する
- 変更しない:
  - GUI の圧縮挙動・設定（`experimental.autoCompactConversation`）・UI
  - CLI 側の token 定数（`extensions/cli/src/util/tokenizer.ts` の `MIN_RESPONSE_TOKENS` 1000 / `MAX_COUNTING_SAFETY_BUFFER` 1000 / `COUNTING_SAFETY_PROPORTION` 0.02 / `ASCII_CHARS_PER_TOKEN` 4）。core `countTokens` の同名定数と同期させる前提で、`core/util/compactionCutoff.ts` に同一値を置いてある。CLI の圧縮系定数（`COMPACTION_SAFETY_BUFFER` 100 / `SUMMARY_OUTPUT_RESERVE_RATIO` 0.35 / `MAX_COMPACTION_RETRIES` 3）もそのまま
- テスト: core `util/compactionCutoff.vitest.ts` 14（gui から移設）、cli `compaction.test.ts` 17 / `compaction.infiniteLoop.test.ts` 3 / `stream/streamChatResponse.autoCompaction.test.ts` 9 / `shared-options.test.ts` 4（新規）/ `stream/streamChatResponse.compactedView.test.ts` 2（新規）、追随として `util/tokenizer.test.ts` 33・`services/ChatHistoryService.test.ts`・`flags/flagProcessor.test.ts`・`stream/streamChatResponse.autoContinuation.test.ts`。core 2192・gui 530・cli 1757 が通過（唯一の失敗は `core/indexing/CodebaseIndexer.vitest.ts` の一時 git repository fixture で、本変更と無関係な環境起因）
- 参照する既存 ADR: ADR 028（cutoff は表示可能 assistant）→ ADR 031（探索は新しい方へ）→ ADR 036（role 制限撤廃・要約表示を全 role へ）が現在の cutoff 規則。ADR 081（要約は user として挿入）の形を CLI へ拡張し、文言を `formatConversationSummaryMessage` に集約した。ADR 037（圧縮呼び出しは固定 system prompt）は共用により字面でも一致した。ADR 029（停止後に LLM リクエストを発火しない）を圧縮呼び出しへ拡張し、中断時は no-op とした。ADR 096 は番号連番の書式サンプル
