# ADR 012: キー無し OpenAI 互換プロバイダはプレースホルダ apiKey で守る

## 状態

受理済み（2026-11-21）

## 背景

`openai` 7.x の `OpenAI` コンストラクタは、`apiKey` / `adminAPIKey` / `workloadIdentity` がすべて falsy だと `OpenAIError("Missing credentials. ...")` を投げる（`node_modules/openai/src/client.ts`）。空文字列も falsy として拒否される。

`@continuedev/openai-adapters` の `src/apis/OpenAI.ts` は `apiKey: config.apiKey ?? ""` でクライアントを構築していた。さらにコア側 `core/llm/index.ts` の `createOpenAiAdapter()` は `apiKey: this.apiKey ?? ""` を渡す。よって API キーを設定していない ollama / lmstudio / llama.cpp / llamafile / clawrouter は、リクエスト送信前であるクライアント構築の時点で失敗していた。vitest では `src/apis/ClawRouter.test.ts`（3 件）と `src/test/main.test.ts` の ollama apiBase テスト（5 件）が同じ例外で失敗した。

## 決定

- `src/apis/OpenAI.ts` で `const PLACEHOLDER_API_KEY = "unused"` を定義し、クライアント構築を `apiKey: config.apiKey || PLACEHOLDER_API_KEY` とする。
- 独自に構築するリクエストのヘッダー（`getHeaders()` の `Authorization` と `x-api-key`）は `config.apiKey` のままにし、プレースホルダを実 API へ送らない。
- `src/apis/Azure.ts` は `azureConfig.apiKey` を素通しする。Azure は API キー必須の設定であり、構築時例外は設定ミスを早期に知らせる挙動として許容する。
- キャストや `dangerouslyAllowBrowser` などで検証を迂回する方法は採らない。

## 影響

- プラス: キー無しローカル環境が復旧した。キーが無いまま本 API を使う設定は、従来通りサーバー側の 401 で失敗する形状を保つ（SDK 独自の構築時例外にはならない）。
- マイナス: SDK 組み込みメソッド（`this.openai.embeddings.create` や `models.list`）は SDK 側の `apiKey` を認可に使うため、キー無し環境では `Bearer unused` が載る。ローカル OpenAI 互換サーバーは認可を検証しない前提に依存する（core の `Ollama` はキーが無いとき `Authorization` ヘッダー自体を立てない設計で、同じ前提を明示している）。
- 検証: 2026-11-21 に `continue/packages/openai-adapters` で `npx vitest run` を実行し、修正前の `8 failed | 138 passed | 5 skipped` が **0 failed** へ転じたことをオーナーが確認。`npm run build`（tsc）と `npm run format:check` も成功。
- 関連: `.continue/knowledge/2026-11-21-openai-7-client-rejects-empty-apikey.md`
