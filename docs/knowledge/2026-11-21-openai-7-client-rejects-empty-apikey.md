# openai 7.x は空 `apiKey` を構築時に拒否する

`continue/packages/openai-adapters` の `npm run build` は通り、`npx vitest run` で 8 件が失敗した原因の実測記録。

## SDK 側の仕様

- `node_modules/openai/src/client.ts` の検証:

  ```ts
  if (!providerRuntime && !apiKey && !adminAPIKey && !workloadIdentity) {
    throw new Errors.OpenAIError(
      "Missing credentials. Please pass an `apiKey`, `workloadIdentity`, `adminAPIKey`, or set the `OPENAI_API_KEY` or `OPENAI_ADMIN_KEY` environment variable.",
    );
  }
  ```

- 7.x では `apiKey` に対する検査が truthiness ベースなので、**空文字列は不合格**。`apiKey: ""` は例外になる。
- 旧バージョンでは通っていたため、「キーが無いときは空文字を入れておけばコンストラクタは安全」という書き方が、更新後に致命的な反転をした。

## 該当箇所（openai-adapters）

- `new OpenAI(` を呼ぶのは `src/apis/OpenAI.ts` と `src/apis/Azure.ts` の 2 箇所のみ。
- `src/index.ts` の `openAICompatible()` を経由する ollama / lmstudio / llama.cpp / llamafile / clawrouter / 各種 OpenAI 互換プロバイダは、必ず `OpenAIApi` の構築を通る。
- core からの経路: `core/llm/index.ts` の `createOpenAiAdapter()` が `apiKey: this.apiKey ?? ""` を渡す。キー未設定のモデルはここで空文字を受け取る。
- 失敗は型ではなく実行時例外なので、`npm run build`（tsc）は成功し、テストと実運用でのみ表面化する。

## 採った対処

- `src/apis/OpenAI.ts` に `const PLACEHOLDER_API_KEY = "unused";` を置き、クライアント構築は `apiKey: config.apiKey || PLACEHOLDER_API_KEY`。
- `getHeaders()` の `Authorization` / `x-api-key` は `config.apiKey` のまま。ただし SDK 組み込みメソッド（`embeddings.create` / `models.list`）は SDK の `apiKey` を認可に使うため、キー無し環境では `Bearer unused` が出る。
- `src/apis/Azure.ts` は `azureConfig.apiKey` を素通し（Azure はキー必須）。
- `OpenAIConfigSchema` の `apiKey` は `z.string().optional()` なので、`||` で補完すれば `undefined` と空文字の両方を扱える。

## テスト運用の事実

- `npm test` は `vitest` そのものなので watch モードで起動する。単発実行は `npx vitest run`。
- `vitest.config.ts` は `src/**/*.live.test.{ts,tsx}` を exclude している。
- キーが無い環境でも落ちない設計: `main.test.ts` は `IGNORE_API_KEY_TESTS=true` でスキップ分岐、`apiKey` 未設定のテストは生成されない。`vercel-sdk.test.ts` / `cli-tools.test.ts` は `process.env.*_API_KEY` の有無で `describe` を切り替え `test.skip` を立てる。
- 2026-11-21 の `openai-adapters` 実行結果: 修正前は `Tests 8 failed | 138 passed | 5 skipped`、対処後は **0 failed**。
- 関連 ADR: 012（キー無し OpenAI 互換プロバイダはプレースホルダ apiKey で守る）
