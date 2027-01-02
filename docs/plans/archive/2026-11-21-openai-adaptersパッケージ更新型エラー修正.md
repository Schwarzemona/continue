---
name: openai-adaptersパッケージ更新型エラー修正
copyright: © 2026 Schwarzemona All rights reserved.
---

# openai-adaptersパッケージ更新型エラー修正

## テーマの目的

`continue/packages/openai-adapters` で、依存パッケージのアップデート後に新たに発生した TypeScript の型エラーを修正する。

## テーマのコンテキスト

`continue/packages/openai-adapters/package.json` の依存更新により、以下の型エラーが発生した。

```
src/apis/Anthropic.ts(149,7): error TS2353: 'top_p' does not exist in type 'MessageCreateParams'.
src/apis/Anthropic.ts(168,7): error TS2741: Property 'caller' is missing ... required in type 'ToolUseBlock'.
src/apis/AnthropicCachingStrategies.ts(75,3): error TS2322: ... not assignable to type 'MessageParam[]'.
src/apis/AnthropicCachingStrategies.ts(121,5): error TS2322: ... not assignable to type 'MessageParam[]'.
src/apis/openaiResponses.ts(97,7): error TS2322: Type 'ResponseInputAudio' is not assignable to type 'ResponseInputContent | undefined'.
```

新しい SDK 型の調査結果:

- `@anthropic-ai/sdk` の `MessageCreateParamsBase` に `top_p` が存在しない（Anthropic 側で廃止された）。
- `ToolUseBlock` は `caller` が必須。パラメータ側の `ToolUseBlockParam` では `caller` は任意。
- `MessageParam = UserMessageParam | AssistantMessageParam | SystemMessageParam` で、`SystemMessageParam.content` は `string | TextBlockParam[]` のみ。
- `openai` の `ResponseInputContent = ResponseInputText | ResponseInputImage | ResponseInputFile` で、`ResponseInputAudio` は含まれない（`ResponseInputMessageContentList = Array<ResponseInputContent>`）。

## テーマの作業計画

1. `Anthropic.ts`: `top_p` を送信から除去し、`convertToolCallsToBlocks` の戻り値を `ToolUseBlockParam` に変更する。
2. `AnthropicCachingStrategies.ts`: メッセージ複製とキャッシュ制御追加を、役割で絞込みしてから行う形へ書き換え、`MessageParam[]` への代入が成立するようにする。
3. `openaiResponses.ts`: Responses API の入力コンテンツ一覧が `input_audio` を受け付けないため、音声パートをスキップする扱いにする。
4. 各ファイルの型反映を読み取りで確認する。

## テーマでの問題

- `@anthropic-ai/sdk` 1.11.0 で `MessageCreateParamsBase` からサンプリング関連プロパティが完全に削除されていた。`temperature` / `top_p` / `top_k` は型定義上に一文字も存在しない（CHANGELOG にも temperature 廃止の記載あり）。`output_config.effort` へ移行する運用になったため、openai-adapters 側の `Anthropic.ts` からは転送しない方針にした（core 側の `core/llm/llms/Anthropic.ts` と同じ扱い）。
- 新しい SDK で `ToolUseBlock` は `caller` 必須に変更された。リクエスト側で使う `ToolUseBlockParam` では `caller` が任意なので、戻り値型を `ToolUseBlockParam` へ変更して解決した。
- `MessageParam = UserMessageParam | AssistantMessageParam | SystemMessageParam` で、`SystemMessageParam.content` は `string | TextBlockParam[]` のみ。メッセージを役割で絞り込まない spread だと `content` が `ContentBlockParam[]` に広がって `MessageParam[]` へ代入できなかった。`role === "system"` を早期 return して user/assistant に狭めてから content を扱う形へ書き換えて解決した。
- `openai` 7.x で `ResponseInputContent = ResponseInputText | ResponseInputImage | ResponseInputFile` となり `ResponseInputAudio` が外れた。`ResponseInputMessageContentList = Array<ResponseInputContent>` へ音声ブロックは入れられないため、`convertAudioPart` を削除して `input_audio` は警告付きでスキップする扱いにした。

## 問題に対し試行したこと

- installed な `@anthropic-ai/sdk` と `openai` の型定義を読み、変更された型を特定した。
- `AnthropicCachingStrategies.test.ts` と `Anthropic.test.ts` を確認し、書き換え後の挙動（string content はそのまま、大きい content は `cache_control` 付き配列へ、元 body の content ブロックは変更しない）が既存テストの期待値と一致することを検証した。

## このテーマで分かった情報

- 上記「テーマのコンテキスト」の新 SDK 型の調査結果。
- `ToolUseBlock`（レスポンス側）は `caller` 必須、`ToolUseBlockParam`（リクエスト側）は `caller` 任意。
- Continue はシステムプロンプトを常に最上位の `system` フィールドで送信するため、`messages` 配列に `system` 役割は出現しない（型上にだけ存在する）。
- Continue core は `input_audio` 内容パートを生成しない（`openai-adapters` 内の参照のみ）。よって音声パートをスキップする実影響はない。

## このテーマで新しく決めたこと

- Anthropic 系アダプタでは `temperature` / `top_p` / `top_k` を送信しない。core 側と同じ理由のコメントを `Anthropic.ts` に明記し、将来再追加による型エラーを防ぐ。
- Responses API 変換では `input_audio` を `console.warn` 付きでスキップする（型を通すために `as any` は使わない）。
- 型を通すためだけにキャストへ頼らず、役割で絞り込む（discriminated union の絞込み）を使う。

## テーマの完了（2026-11-21）

- 実装: `Anthropic.ts`（`top_p` と `temperature` の送信削除 + 理由コメント、`convertToolCallsToBlocks` を `ToolUseBlockParam` へ変更）、`AnthropicCachingStrategies.ts`（`cloneMessageForCaching` 追加と system 役割の絞り込み）、`openaiResponses.ts`（`convertAudioPart` 削除と `input_audio` の warn スキップ）。
- 記録: ナレッジ `.continue/knowledge/2026-11-21-anthropic-sdk-1.11-openai-7-type-changes.md`、ADR 008 を受理済みへ昇格、ADR 011（`input_audio` を Responses API 変換でスキップ）を新規作成。
- 検証（2026-11-21）: ユーザーが `continue/packages/openai-adapters` で `npm run build`（tsc）と `npm run format:check` を実行し、成功。型エラーは解消した。
- テスト実行についての事実: `vitest.config.ts` が `src/**/*.live.test.{ts,tsx}` を exclude しており、API キーが無い環境では `main.test.ts`（`IGNORE_API_KEY_TESTS`）と各 provider テスト（`process.env.*_API_KEY`）が自動でスキップされる。キー不要の単体テストのみが走る。
- 残タスク: 実際の Anthropic 応答品質への影響測定。単体テスト（`npx vitest run`）は同日に 0 failed で完了した（ADR 008 と ADR 012 に記録）。
