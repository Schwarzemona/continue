---
name: run_terminal_commandの待機有無はtimeoutSecondsの30秒境界で決まる
copyright: © 2026 Schwarzemona All rights reserved.
---

# run_terminal_commandの待機有無はtimeoutSecondsの30秒境界で決まる

## 事実

- `waitForCompletion` は**ツールスキーマから削除（コメント化）済み**。impl は
  `getBooleanArg(args, "waitForCompletion") ?? timeoutSeconds <= DEFAULT_TOOL_TIMEOUT_SECONDS(30)`
  で判定するため、**既定は「待機する」に反転**した。明示指定は引き続き尊重される
  （`workingDir`/`tailLines`/`maxOutputPattern` と同じ「スキーマ外・impl生存」パターン）。
- `timeoutSeconds` は 1〜3600 秒に clamp され、**待機の上限であると同時にモード選択子**
  となった。30秒超＝バックグラウンド実行で、このモードでは `setTimeout` を張らないため
  プロセスは殺されない（値はKill用途には使われない）。
- バックグラウンド完走時の出力と status は `onPartialOutput` → core.ts の
  `toolCallPartialOutput` → `Chat.tsx` の `updateToolCallOutput` で
  `toolCallStates.output` に書き戻される。`constructMessages` は毎ターンそこから
  tool メッセージを作り直す（`RunTerminalCommand` は `renderContextItemsWithStatus` で
  末尾に `[Status: …]` を付与）ため、**結果取り出しの追加ターンは不要**。
  追加ターンで取り出す経路として `get_terminal_output`
  （`core/tools/implementations/getTerminalOutput.ts`）が 2026-12-28 に追加され、
  `processTerminalStates` の保持内容を直接読める（`toolCallId` 省略で実行中ID一覧）。

## 影響

- 長時間コマンド（ビルド・テストスイート）でエージェントが10分ブロックすることが無い。
  `timeoutSeconds: 600` は「待つ」ではなく「バックグラウンドに回す」意味になる。
- **dev server / watch / `tail -f` 系の起動は既定指定だと30秒で SIGTERM 殺しになる**。
  バックグラウンドで走らせるには `timeoutSeconds` を31以上に指定する（意図的だが間接的な指定）。
- スキーマから消えた後もモデルが `waitForCompletion` を送ってくることがあるが、
  impl が読むので挙動は正しい（トークンの無駄のみ）。

## テスト

- `core/tools/implementations/runTerminalCommand.vitest.ts` の
  `describe("waitForCompletion derived from timeoutSeconds")` 3件
  （既定で待機 / 30秒超で待機せず完走出力は partial output で届く / 明示 false 尊重）。
- 既存の待機系テストは全て `waitForCompletion` を明示しているため無変更で通る。
