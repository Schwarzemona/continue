---
name: openaiクライアントの空apiKey拒否修正
copyright: © 2026 Schwarzemona All rights reserved.
---

# openaiクライアントの空apiKey拒否修正

## テーマの目的

`openai` 7.x への更新で `new OpenAI()` が空文字の `apiKey` を例外にするようになり、`openai-adapters` のテスト 8 件と core 経由の実運用が壊れている。キーを持たない OpenAI 互換ローカルプロバイダを動かせる状態へ戻す。

## テーマのコンテキスト

`npx vitest run` の結果: `Test Files 2 failed | 12 passed | 2 skipped`、`Tests 8 failed | 138 passed | 5 skipped`。
失敗は全て同一原因。

```
Error: Missing credentials. Please pass an `apiKey`, `workloadIdentity`, `adminAPIKey`, or set the `OPENAI_API_KEY` or `OPENAI_ADMIN_KEY` environment variable.
  new OpenAI node_modules/openai/src/client.ts:633:13
  new OpenAIApi src/apis/OpenAI.ts:43:19
```

- 失敗ファイル: `src/apis/ClawRouter.test.ts`（3 件）と `src/test/main.test.ts` の ollama apiBase テスト（5 件）。
- `openai/src/client.ts` の検証は `if (!providerRuntime && !apiKey && !adminAPIKey && !workloadIdentity)` で throw する。旧バージョンでは `apiKey: ""` が文字列として通っていたが、7.x では falsy 扱いで拒否される。
- 呼び出し側: `src/apis/OpenAI.ts` は `apiKey: config.apiKey ?? ""` を渡す。`core/llm/index.ts` の `createOpenAiAdapter()` は `apiKey: this.apiKey ?? ""` を渡す。よって APIキーを設定していない ollama / lmstudio / llama.cpp / llamafile / clawrouter は **クライアント構築時点で throw** する（実行時回帰）。
- `src/apis/Azure.ts` も `apiKey: azureConfig.apiKey` を素通ししており、キー未指定なら同様に throw する（Azure は必須キーなので実害は低い）。

## テーマの作業計画

1. `src/apis/OpenAI.ts` のクライアント構築で、キーが無いときは空でないプレースホルダを使う。
2. ヘッダー生成（`getHeaders`）は `config.apiKey` のままにし、偽キーを実 API へ送る挙動を変えない。
3. `npx vitest run` を再実行して 8 件の解消を確認する。

## テーマでの問題

- openai 7.x の `OpenAI` コンストラクタは `apiKey` が空文字でも throw する。`config.apiKey ?? ""` という旧来の安全な書き方が、新バージョンでは逆効果になっていた。
- 実運用への波及: `core/llm/index.ts` の `createOpenAiAdapter()` は `apiKey: this.apiKey ?? ""` を渡すため、キー未設定の OpenAI 互換プロバイダはアダプタ構築時点で失敗する。
- 修正実施: `src/apis/OpenAI.ts` に `const PLACEHOLDER_API_KEY = "unused"` を定義し、クライアント構築を `apiKey: config.apiKey || PLACEHOLDER_API_KEY` に変更。`getHeaders()` は `config.apiKey` を使うため、偽キーを実リクエストへ送る変更にはなっていない。
- 未検証: `npx vitest run` で 8 件が解消すること、`npm run build` が通ること。

## 問題に対し試行したこと

- `openai/src/client.ts` の検証条件を読んで、空文字拒否が新版の仕様であることを確認した。
- `ClawRouter.test.ts` が `apiKey` 無し設定と `"test-key"` 指定設定の両方を持つことを確認し、プレースホルダ導入が `Bearer test-key` 検証を壊さないことを確認した。
- `core/llm/llms/Ollama.ts` はキーが無いとき `Authorization` ヘッダー自体を立てない設計であることを確認した。

## このテーマで分かった情報

- openai 7.x は `apiKey` / `adminAPIKey` / `workloadIdentity` のいずれも falsy なら構築時点で `OpenAIError` を投げる（`openai/src/client.ts`）。
- openai-adapters のローカル系プロバイダは `openAICompatible()` 経由で必ず `OpenAIApi` を構築するため、キー無し設定が型ではなく構築の段階で詰まる。

## このテーマで新しく決めたこと

- キー無し運用を壊さないため、`OpenAIApi` は空または欠落の `apiKey` をプレースホルダ `"unused"` で補う。実 API には影響しない（本物のキーが無いリクエストは従来通りサーバー側の 401 で落ちる）。
- `src/apis/Azure.ts` は素通しのままにする。Azure は API キー必須であり、構築時 throw は設定ミスを早期に伝える挙動として許容する。
- 偽キーを送らないために、`getHeaders()` の `Authorization` / `x-api-key` は `config.apiKey` のまま維持する。

## テーマの完了（2026-11-21）

- 検証: ユーザーが `continue/packages/openai-adapters` で `npx vitest run` を実行し **0 failed**（修正前は `Tests 8 failed | 138 passed | 5 skipped`）。`npm run build`（tsc）と `npm run format:check` も成功。
- 記録: ADR 012「キー無し OpenAI 互換プロバイダはプレースホルダ apiKey で守る」を受理済みで作成。ナレッジ `.continue/knowledge/2026-11-21-openai-7-client-rejects-empty-apikey.md`。
- 残課題: 認証必須の OpenAI 互換サーバー（例: vLLM を `--api-key` で運用）で `"unused"` を使う場合の挙動実測。キー無しで公式 API を使う設定が従来通り 401 で失敗することの確認。
