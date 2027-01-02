# ADR 008: Anthropic へサンプリングパラメータ（temperature / top_p / top_k）を送らない

## ステータス

受理済み（2026-11-21）

## コンテキスト

`@anthropic-ai/sdk` 1.11 への更新で `MessageCreateParams` から `temperature` / `top_p` / `top_k` が完全に削除された（Anthropic 側で廃止。`messages.d.ts` 内を検索して 0 件）。`openai-adapters` の `src/apis/Anthropic.ts` はこれらの送信を残しており、TS2353 等の新規型エラーとして表面化した。推論深度は `thinking` / `output_config.effort` で制御する新形状へ移行している。

## 決定

- Anthropic へは `temperature` / `top_p` / `top_k` を一切送信しない。
- 推論深度・出力の重みは `thinking` と `output_config.effort` で表現する。
- 送信しないものとします。理由はコード内コメントに明記する（`core/llm/llms/Anthropic.ts` と `openai-adapters/src/apis/Anthropic.ts` で同じ文言）。

## 結果

- プラス: SDK 型と整合し、新 API 準拠の保守となる。潜在的な不整合（削除済パラメータの注入）が消えた。
- マイナス: 挙動変更である。モデルによって推論・出力特性が変わり得る（旧パラメータで細調教していた設定は再現不能）。ユーザー設定にサンプリングパラメータが残っている場合、無視される。
- 未解決: 実際の応答品質への影響は未測定。
- 実装完了（2026-11-21）: `core/llm/llms/Anthropic.ts` と `openai-adapters/src/apis/Anthropic.ts` の両方で送信を削除。openai-adapters 側でもオーナーが `temperature` を削除し、報告されていた型エラーは解消される見込み。
- 検証（2026-11-21）: オーナーが `continue/packages/openai-adapters` で `npm run build`（tsc）と `npm run format:check` を実行し、成功を確認した。型エラーは全て解消している。
- テスト（2026-11-21）: `npx vitest run` を実行し **0 failed**（オーナー確認）。`vitest.config.ts` が `src/**/*.live.test.{ts,tsx}` を exclude しているため live テストは走らず、`main.test.ts`（`IGNORE_API_KEY_TESTS`）と各 provider テスト（`process.env.*_API_KEY`）は自動スキップされる。Anthropic の tool_use / caching 経路を扱うテストはキー不要で、全て成功した。
- 残タスク: 実際の Anthropic 応答品質への影響測定（推論・出力特性が `completionOptions` のサンプリング設定に依存しなくなる変更の実測）。
- 関連: `.continue/knowledge/2026-11-21-anthropic-sdk-1.11-openai-7-type-changes.md`
