# ADR 049: OpenAI 互換 chat completions プロバイダは native messages を送り ChatML 統一の対象外とする

## 状態

受理済み(2026-12-06)

## 背景

コミット `7b6d7c5` でチャットテンプレートを ChatML に統一し、`autodetectTemplateFunction` からモデル名による判定が消えた。その結果、`PROVIDER_HANDLES_TEMPLATING` に未登録の OpenAI 互換 chat completions プロバイダ(cerebras / cometapi / deepinfra / fireworks、および azure / vllm / scaleway / moonshot など計 18)で、`messages[].content` へ ChatML が適用されて誤送信となった。`core/llm/llms/OpenAI-compatible-core.vitest.ts` と `OpenAI-compatible.vitest.ts` で計 20 件のテストが失敗した(期待値はネイティブな `content: "hello"`)。

OpenAI 互換 chat completions API は messages 配列をそのまま受け取り、チャットテンプレートはサーバー側が適用する。クライアントが content 内へ `<|im_start|>` を埋め込むのは本来の使い方ではない。

## 決定

- OpenAI 互換 chat completions API を使うプロバイダは native messages を送信するものとし、クライアント側の ChatML 適用対象から除外する。
- 除外は `core/llm/autodetect.ts` の `PROVIDER_HANDLES_TEMPLATING` へ providerName を登録して行う(`autodetectTemplateFunction` が `null` を返す)。
- 「モデル名によらず全部 ChatML」を無条件には維持しない。ChatML 統一は、テンプレートが必要、あるいはテンプレートをサーバーが適用しない OS モデル向けの話に留める。
- テストの期待値を ChatML 付きに書き換える案は却下する(実 API の挙動と食い違い、誤送信を固定化するため)。

## 影響

- プラス: native messages が復旧し、OpenAI 互換 API の誤送信が消えた。既存テストは無修正で green(llms 配下 9 ファイル通過)。
- プラス: テンプレート適用の可否が provider 一覧という単一の場所で明確に決定される。
- マイナス: `PROVIDER_HANDLES_TEMPLATING` の管理負荷が増える。新規 native messages プロバイダの登録を忘れると同根のリグレッションが再発する。コード内の TODO(inverted logic 化)がこの負債の解消余地を示している。
- 検証: 2026-12-06 に `core` で `npx vitest run OpenAI-compatible autodetect`(3 ファイル green)、`npx vitest run llm/llms`(9 ファイル green)を確認。
- 関連: `.continue/knowledge/2026-12-06-チャットテンプレートの適用有無はprovider一覧とnoneで決まる.md`
