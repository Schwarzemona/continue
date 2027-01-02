# ADR 011: Responses API 変換では `input_audio` をスキップする

## 状態

受理済み（2026-11-21）

## 背景

`openai` 7.x へ更新した結果、`ResponseInputContent` が `ResponseInputText | ResponseInputImage | ResponseInputFile` となり `ResponseInputAudio` が削除された。`ResponseInputMessageContentList = Array<ResponseInputContent>` のため、`EasyInputMessage` / `ResponseInputItem.Message` の content 配列へ音声ブロックを入れる型上の余地がない。`openai-adapters` の `src/apis/openaiResponses.ts` は音声パートをそのまま変換しており、TS2322 が発生した（`convertAudioPart` の戻り値 `ResponseInputAudio` が代入不可）。

## 決定

- `openaiResponses.ts` の `convertMessageContentPart` では `input_audio` を変換せず、`console.warn` を出して `undefined`（スキップ）を返す。
- `convertAudioPart` と `ResponseInputAudio` / `ChatCompletionContentPartInputAudio` の import は削除する。
- キャスト（`as any`）を用いて型を強制的に適合させ送信する方法は採らない。音声送信が必要になる実際の要件が現れた時点で、Responses API の音声入力仕様を確認して別途実装する。

## 影響

- プラス: SDK 型と整合し、API が受け付けないブロックを送ることで 400 エラーが発生する経路が解消された。`Bedrock.ts` が `input_audio` を明示的に unsupported として throw する既存方針とも方向が揃った。
- マイナス: 音声入力を使う設定では音声パートが黙って破棄される（warn ログは残す）。既存の `convertAudioPart` は削除したので、音声対応を再開する場合は実装の書き直しになる。
- 実測: Continue core は `input_audio` content part を生成していない（`input_audio` の参照は `openai-adapters` の `Bedrock.ts` / `Gemini.ts` / `openaiResponses.ts` の 3 ファイルのみ）。よって本決定による実運用への変化は現時点で観測されていない。
- 関連: `.continue/knowledge/2026-11-21-anthropic-sdk-1.11-openai-7-type-changes.md`
