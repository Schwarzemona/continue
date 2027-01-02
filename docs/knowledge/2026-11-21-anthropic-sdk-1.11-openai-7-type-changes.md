# Anthropic SDK 1.11 / openai 7.x の型変更（openai-adapters 実測より）

`continue/packages/openai-adapters` の依存更新で発生した型エラーを調査中に、installed な型定義（`node_modules/.../resources/*.d.ts`）から確認した事実の集約。

## @anthropic-ai/sdk 1.11.0

- `MessageCreateParamsBase` から `temperature` / `top_p` / `top_k` が完全に削除されている。`resources/messages/messages.d.ts` を検索してもこれらの語は 1 文字も現れない（CHANGELOG にも temperature 廃止に言及する項目がある）。
- 置換先の形状は `thinking`（`{ type: "enabled", budget_tokens }` / `{ type: "adaptive" }`）と `output_config`（`effort: "low" | "medium" | "high" | "xhigh" | "max" | null`、`format: JSONOutputFormat | null`）。
- `ToolUseBlock`（レスポンス側の `ContentBlock` 側）は `caller` が必須（`DirectCaller | ServerToolCaller | ServerToolCaller20260120`）。リクエスト側で組み立てるのは `ToolUseBlockParam` で、`caller` は任意、`cache_control` / `toolset_name` も任意。OpenAI の `tool_calls` を Anthropic ブロックへ変換する処理は `ToolUseBlockParam` を戻り値型にすれば TS2741 を回避できる。
- `MessageParam = UserMessageParam | AssistantMessageParam | SystemMessageParam`。
  - `UserMessageParam.content` / `AssistantMessageParam.content` は `MessageContentParam = string | Array<ContentBlockParam>`（`ContentBlockParam` は TextBlockParam / ImageBlockParam / DocumentBlockParam / ThinkingBlockParam / ToolUseBlockParam / ToolResultBlockParam など 17 種）。
  - `SystemMessageParam.content` は `string | Array<TextBlockParam>` のみ。
  - `ContentBlockParam` 側には `SearchResultBlockParam` が含まれるが、`SearchResultBlockParam` は `SystemMessageParam` の content には使えない。
- トップレベル `system` は `string | Array<TextBlockParam>`。Continue はシステムプロンプトを常にトップレベル `system` で送信するため、`messages` 配列に `system` 役割は出現しない（型上のみ存在）。
- `RawContentBlockStartEvent.content_block` の tool_use は `ToolUseBlock`（`caller` 必須）なので、ストリーム受信側で `caller` を必須として扱うコードは書かない方が安全（Continue は `id` / `name` のみ参照している）。

## openai 7.x（Responses API 側）

- `ResponseInputContent = ResponseInputText | ResponseInputImage | ResponseInputFile`。`ResponseInputAudio` は union から削除された。
- `ResponseInputMessageContentList = Array<ResponseInputContent>` で、`EasyInputMessage.content` と `ResponseInputItem.Message.content` がこれを使う。よって message の content 配列へ音声ブロックは入れられない。
- `ResponseInputItem` union にも単体の音声 item は存在しない（openai 7.x の `resources/responses/responses.d.ts`）。
- 音声パートの扱いはアダプタごとに異なる: `Bedrock.ts` は `input_audio` を `throw new Error("Unsupported part type: input_audio")` で明示拒否、`Gemini.ts` は `input_audio` を扱わない、`openaiResponses.ts` は warn 付きスキップ（ADR 011）。

## TypeScript の対処パターン

- `MessageParam` のような discriminated union に対し、役割で絞り込まないまま spread して `content` を差し戻すと、差し替え後の値が全メンバーへ適用される。`SystemMessageParam` では `ContentBlockParam[]` が `TextBlockParam[]` と非互換で TS2322 になる。
- 対処は `if (message.role === "system") { return message; }` で object 自体を user/assistant へ絞り込んでから `content` を扱うこと。TS は discriminated union の object spread をメンバーごとに分配するので、絞り込み後の fresh object literal は `MessageParam` へ代入できる。
- `Array.isArray(message.content)` は property 経路の型だけを絞り込む。要素型がメンバー間で異なる配列 union（`TextBlockParam[] | ContentBlockParam[]`）に対して `.map()` は「呼び出しシグネチャが互換でない」で失敗するため、先に role で絞り込む必要がある。
- `const content = message.content;` とローカルへ切り出すと `typeof content === "string"` の絞り込みが安定する。分岐がすべて return する形にすれば、後続で `content` が配列側へ絞られたまま使える。
- 型の通過のためだけに `as any` を使わない（型の外れた送信は、API 側でも実際に拒否される）。

## 検証手順

- `continue/packages/openai-adapters` で `npm run build`（tsc）→ TS2353 / TS2741 / TS2322 が消えていることを確認。2026-11-21 に成功済み。
- 同ディレクトリで `npx vitest run`（`npm test` は `vitest` のままなので watch モードで起動する）。一度きりの実行には `run` を付ける。
- `vitest.config.ts` は `include: ["src/**/*.test.{ts,tsx}", "src/**/*.vitest.{ts,tsx}"]` かつ `exclude` に `src/**/*.live.test.{ts,tsx}` を持つ。よって `anthropic-caching.live.test.ts` / `anthropic-caching-scenarios.live.test.ts` は通常の実行では走らない。
- API キーが無くても失敗しない設計: `main.test.ts` は `IGNORE_API_KEY_TESTS=true` でスキップ分岐へ入り、設定に `apiKey` が無いテストは `return` で生成されない。`vercel-sdk.test.ts` / `cli-tools.test.ts` は `process.env.OPENAI_API_KEY` などの有無で `describe` を切り替え、欠如時は `test.skip` を立てる。キー無し環境で走るのは `Anthropic.test.ts` / `AnthropicCachingStrategies.test.ts` / `AnthropicUtils.test.ts` / `Gemini.test.ts` / `OpenRouter.test.ts` / `ClawRouter.test.ts` / `convertToolsToVercel.test.ts` / `vercelStreamConverter.test.ts` などのキー不要テスト。
- 関連 ADR: 008（Anthropic へサンプリングパラメータを送らない）、011（Responses API 変換で `input_audio` をスキップする）。
