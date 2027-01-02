---
name: llmログのstartChatは内部optionsと実送信bodyを分けて持つ
copyright: © 2026 Schwarzemona All rights reserved.
---

# llmログのstartChatは内部optionsと実送信bodyを分けて持つ

2026-12-06 実測（テーマ `コンソール表示と実送信ペイロードの相違解消`）。

## 事実

- `startChat` ログ項目（`core/index.d.ts` の `LLMInteractionStartChat`）は `options` / `toolNames` / `requestBody` / `requestNote` / `provider` を持つ。`options` は内部 `Tool[]` を含めない（`{ ...completionOptions, tools: undefined }`）。ツール名は `effectiveTools`（`pruneInactiveTools` + `applyToolOverrides` 後）の `tool.function.name` をそのまま並べ、**同名重複は潰さない**
- 発行は `BaseLLM.streamChat` 内の閉包 `logStartChat(requestBody?, requestNote?)` 1本に集約され、**実際に送信する経路で1回だけ**呼ばれる（templateMessages 経路 / adapter 経路 / 非 adapter の `_streamChat` 経路のいずれか1つ）。try 直前の無条件発行を置くと、後勝ちでマージされず try 内の発行と二重になる
- `requestBody` が入るのは openaiAdapter 経路のみ。値は `toChatBody(...)` → `modifyChatBody` → `reasoning_effort` 適用後の body で、`openAIAdapterStream` が送る `{ ...body, stream: true }` と同じ形（ログ側でも `stream: useStream` を付与）
- `toChatBody`（`core/llm/openaiTypeConverters.ts`）は tools を `{ type, function: { name, description, parameters, strict } }` のみに絞る。`displayTitle` / `systemMessageDescription` / `group` / `readonly` / `defaultToolPolicy` などの内部フィールドは送信されない
- `systemMessageDescription` を実際に消費するのは `core/tools/systemMessageTools/buildToolsSystemMessage.ts` だけで、`experimental.onlyUseSystemMessageTools === true` または `modelSupportsNativeTools === false` のときに system プロンプトへ `<tool_use_instructions>` として展開される。native tools モードでは完全に未使用の死蔵フィールド
- OpenAI Responses API 経路（`canUseOpenAIResponses`）では実送信は responses 形式なので、ログの chat 形式 body は参考値。`requestNote` にその旨を入れる
- `gui/src/hooks/useLLMLog.ts` の reducer は `interaction.start = item` の後勝ち。そのため `startChat` を複数回発行しても表示は1ブロックのみで、内部設定と送信bodyが同一 JSON に混在して見える
- ログ項目へのフィールド追加に `core/protocol/passThrough.ts` の編集は不要。`extensions/vscode/src/ContinueConsoleWebviewViewProvider.ts` は `LLMInteractionItem` をそのまま webview へ中継し、`LLMFullLog` の型は `core/index.d.ts` のみ
- 同名ツールの多重登録は `core/config/profile/doLoadConfig.ts` が `type: "warning"` で `duplicateToolNames` を報告するが、**除去はしない**。実送信 tools にも重複が残る
- GUI コンソールの訳語は「送信内容」（送信ペイロードではない）と「内部設定」。`requestBody` 未記録の経路は「この経路では送信内容は記録されません。下の内部設定のみが表示されています。」を出す

## 手順・パターン

- core のログ形状テストは Vitest（`*.vitest.ts`）で作る。Jest は現状 `test/jest.setup-after-env.js` の node-fetch require が ESM で落ちる（ナレッジ `2026-11-25-coreのjestスイート実行不可とvitestでテストする.md`）
- `streamChat` を通す最小スタブ:
  - `class LLM extends BaseLLM` で `static providerName = "openai"`、`protected _streamChat` は `throw`（adapter 経路だけ通す）
  - 既定コンストラクタで `this.useOpenAIAdapterFor = ["*"]` と `this.templateMessages = undefined` を設定（`createOpenAiAdapter` を通過させるため。`useOpenAIAdapterFor` が空だと `openaiAdapter` が undefined で非 adapter 経路へ落ちる）
  - `this.openaiAdapter = { chatCompletionStream: () => (async function* () { yield { id, choices: [{ index: 0, delta: { content } }] }; })() } as unknown as BaseLlmApi` で `openAIAdapterStream` 経由の yield 形を維持する
- `llmRequestHook` を渡すと `DevDataSqliteDb.logTokensGeneratedInWindow` が sqlite を触るため、`vi.mock("../data/devdataSqlite", () => ({ DevDataSqliteDb: { logTokensGenerated: vi.fn() } }))` で遮断する
- 送信bodyに内部フィールドが混ざっていないかの検証は `JSON.stringify(requestBody)` に対して `not.toContain("systemMessageDescription")` とするのが手軽。tools のフィールドは `Object.keys(body.tools[0])` が `["type","function"]` であることで確認できる
- GUI のラベル文言はテスト期待値と直結する（ナレッジ `2026-12-06-GUIローカライズ文言を検証するテスト期待値の同期.md`）。ラベルを全角含みの固定文字列にしている場合、翻訳変更時に文言断片（`screen.getByText("tools")` 等）の曖昧一致で化けるため、ラベル全文で引く

関連: ADR 048、ナレッジ `2026-12-05-chat-body生成はcoreとopenai-adaptersの二経路に分かれる.md`、`2026-11-25-coreのjestスイート実行不可とvitestでテストする.md`、テーマ `archive/2026-12-06-コンソール表示と実送信内容の相違解消.md`
