---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 041: Anthropic の推論は adaptive thinking と output_config.effort で制御し、budget_tokens は送らない

## 状態

受理済み（2026-12-05）

## 背景

ADR 008 で Anthropic へサンプリングパラメータを送らない決定をした際、推論深度は `thinking` / `output_config.effort` で表現する方針だけが示され、実装は旧世代の形状が残っていた。fork の `core/llm/llms/Anthropic.ts` は推論 ON 時に

```ts
// 変更前
thinking: options.reasoning
  ? {
      type: "enabled" as const,
      budget_tokens: options.reasoningBudgetTokens ?? DEFAULT_REASONING_TOKENS,
    }
  : undefined,
```

としていた。新世代の API はこの形状を **400 エラーで拒否**する（ユーザーの報告で確認）。深さは `thinking` の budget ではなく `output_config.effort` が担い、`@anthropic-ai/sdk` 1.11 の型も `thinking: { type: "adaptive", display?: "summarized" | "omitted" | "auto" }` と `output_config.effort: "low" | "medium" | "high" | "xhigh" | "max"` を期待している。

さらに最新世代のモデルでは `display` の既定が `omitted` で、思考の中身が返らない。Continue の GUI は thinking ブロックを表示しているため、`omitted` のままでは思考欄が空になる。

## 決定

### 1. adaptive + output_config.effort のみをサポートする

```ts
// core/llm/llms/Anthropic.ts convertArgs
const reasoningEffort = resolveReasoningEffort(options);
const finalOptions = {
  ...
  // 最新世代は thinking の既定が adaptive で、深さは output_config.effort が担う。
  // display の既定は omitted なので、思考を表示するには summarized が必要。
  thinking: reasoningEffort
    ? {
        type: "adaptive" as const,
        display: "summarized" as const,
      }
    : undefined,
  output_config: reasoningEffort
    ? ({ effort: reasoningEffort } as MessageCreateParams["output_config"])
    : undefined,
```

- 強度一覧と既定値は ADR 039 の `EFFORTS_BY_PROVIDER` / `resolveReasoningEffort` から取る（Anthropic は `low`〜`max`、既定 `medium`）
- `budget_tokens` は送らない。`thinking: { type: "enabled" }` の旧世代形状は**サポート対象外**
- Anthropic で `DEFAULT_REASONING_TOKENS`（2048）を使わなくなった。定数自体は `Cohere` が使用しているため `core/llm/constants.ts` に残す

### 2. GUI は Anthropic へ budget を送らない

`buildReasoningCompletionOptions` は強度一覧が非空の provider で `reasoningEffort` を送り、`reasoningBudgetTokens` を注入しない（ADR 038）。

### 3. `display: "summarized"` を固定で送る

設定項目は追加しない。思考を返さない選択肢（`omitted` / `auto`）は GUI の表示機能と矛盾するため本件の範囲では持たない。

## 影響

- プラス: 推論 ON の Anthropic リクエストが 400 エラーを返さなくなる。強度選択がそのまま `output_config.effort` へ対応し、思考ブロックは表示されたまま深さを変えられる
- マイナス: トークン単位で思考量を決めたい設定は表現できない。Vertex AI・Bedrock 経由の Anthropic と openai-adapters 側の `AnthropicApi` は本件の範囲では変換を追加していないため、強度一覧も非表示のまま（将来対応候補）
- `display` の固定値は Anthropic 側仕様変更の追跡が必要になる
- テスト: `core/llm/llms/Anthropic.vitest.ts` に強度ケース（`reasoning_effort` 対応の送信形状、`thinking.type: "adaptive"` と `output_config.effort` の同時送信）を追加済み

関連: ADR 008 `008-dont-send-sampling-params-to-anthropic.md`、ADR 039、ADR 040、ナレッジ `2026-12-05-provider別推論強度パラメータ実在形.md`
