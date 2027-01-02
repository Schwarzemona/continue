---
name: GUIの待機型対話ツールはrespondImmediately-falseとthunk再開で実装する
copyright: © 2026 Schwarzemona All rights reserved.
---

# GUIの待機型対話ツールはrespondImmediately-falseとthunk再開で実装する

## 概要

`ask_question` のような「ユーザー操作を待つ」ツールは、core 側のプロトコルメッセージを増やさず、client 編集ツールと同じ「待機→UI操作→thunkで再開」パターンで実装した。

## 実装パターン

1. **定義**: `core/tools/definitions/askQuestion.ts`。GUI 専用 UI を持つツールは `toolCallIcon` を設定しないこと。`ToolCallDiv/index.tsx` は icon を持つツールを `SimpleToolCallUI` へ分流して `FunctionSpecificToolCallDiv` が呼ばれない。
2. **登録**: `core/tools/builtIn.ts` の `INTERACTIVE_CLIENT_TOOLS` に登録。`CLIENT_TOOLS_IMPLS`(edit系3ツール)へ直接混ぜると `callToolById` の編集ロック(editToolQueue)対象になり、ユーザー操作待ちでロックが解けず後続の edit ツールが詰まる。`callToolById.ts` は `isClientTool = isClientEditTool || INTERACTIVE_CLIENT_TOOLS.includes(...)` でクライアント側実行へ分流するが、ロック取得は edit 系のみ。
3. **impl**: `gui/src/util/clientTools/askQuestionImpl.ts` は `{ respondImmediately: false, output: undefined }` を返すだけ。tool call は `calling` のまま待機する。
4. **確定と再開**: `gui/src/redux/thunks/respondToQuestion.ts` が `updateToolCallOutput`(回答ContextItem) → `acceptToolCall` → `streamResponseAfterToolCall` の順で dispatch する。これは `handleApplyStateUpdate` の apply `closed` 時、および `cancelToolCallThunk` の再開経路と同一パターン。二重回答防止に `toolCallState?.status !== "calling"` でガードする。
5. **UI**: `gui/src/pages/gui/ToolCallDiv/AskQuestion.tsx` を `FunctionSpecificToolCallDiv.tsx` の case で表示。`calling` かつ未出力のとき選択肢ボタン+自由記述欄(空Enterで defaultAnswer)、回答済みは静的表示。

## 自動実行の境界(混在ターン)

`streamNormalInput` のステップ4は、同一メッセージに `allowedWithPermission` の呼び出しが混在する場合 `readonly: true` の組み込みツールのみ自動実行する。`ask_question` は `readonly: true` なので自動実行されるが、`write_checklist` / `spawn_subagent` は `readonly: false` のためそのケースでは手動実行待ちになる(既存ツールと同じ挙動)。

## 表示順の規約

GUI のツール設定一覧(`ToolPoliciesGroup`)は `config.tools` の配列順をそのまま表示する。`getBaseToolDefinitions()` の登録順が表示順になるため、機能グループのまとまりを保ち、末尾(rules/skills/spawn_subagent は `doLoadConfig` が後追い追加)を割り込まない位置に新規ツールを追加する。規約は `core/tools/index.ts` 直下のコメントに記載。

## 関連

- client 編集ツールの apply ライフサイクル: `2026-12-05-client編集ツールのapplyライフサイクルと実行時直列化キュー.md`
- toolCallIcon と heroicons: `2026-12-07-toolcalliconはheroiconsの実export名に限られる.md`
