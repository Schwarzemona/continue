# @anthropic-ai/sdk 1.11 と openai 7.62 の API 変更知識

テーマ「openai-adaptersパッケージ更新型エラー修正」および「coreとguiのパッケージ更新型エラー修正」で installed 型定義から確認した事実の集約。

## @anthropic-ai/sdk 1.11

- `ToolUseBlock` は `caller` プロパティが必須。パラメータ側の `ToolUseBlockParam` では `caller` は任意（送信側は Param 型で受けるのが正）。
- `MessageCreateParamsBase` から `temperature` / `top_p` / `top_k` が完全に削除された（Anthropic 側で廃止。`messages.d.ts` 内を `temperature` で検索して 0 件であることを確認）。推論深度は `thinking` と `output_config.effort` で制御する形状へ移行済み。→ 方針は ADR 008。
- `MessageParam = UserMessageParam | AssistantMessageParam | SystemMessageParam`。`SystemMessageParam.content` は `string | TextBlockParam[]` のみ（キャッシュ制御のブロック追加は役割で絞込んで行う必要がある）。

## openai 7.62

- tool call の `call_id` が optional 化。
- Responses API の `ResponseInputContent = ResponseInputText | ResponseInputImage | ResponseInputFile` で `ResponseInputAudio` を含まない（`ResponseInputMessageContentList = Array<ResponseInputContent>`）。音声パートは入力コンテンツ一覧では受け付けないためスキップ扱いとする。

## 補記（zod 関連）

- core は `file:` 参照で `packages/config-yaml` の zod を共有するため、zod バージョン整合は core 挙動に直結する（zod4 詳細は `2026-11-20-zod4-migration.md` / ADR 006 参照）。
