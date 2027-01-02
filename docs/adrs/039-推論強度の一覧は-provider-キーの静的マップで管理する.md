---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 039: 推論強度の一覧は provider キーの静的マップで管理する

## 状態

受理済み（2026-12-05）

## 背景

強度の選択肢は provider とモデル世代で受け付ける値が違う。OpenAI は `minimal`〜`max`、Anthropic の adaptive は `low`〜`max`、Gemini の `thinkingLevel` は `minimal`〜`xhigh`（`max` は存在しない）。モデル単位の許可値を判定しようすると、モデル名パターン（`gemini-3` / `gemma` / `qwen` 等）での分岐が増える。fork には既に `core/llm/autodetect.ts` と `core/llm/toolSupport.ts` でモデル名パターンの判定があり、これ以上増やすと上流取り込み時の衝突面と誤判定の両者が増える。

## 決定

`core/llm/reasoningEfforts.ts` に provider キーのマップ1本だけを持つのみとする。

```ts
const EFFORTS_BY_PROVIDER: Record<string, ReasoningEffort[]> = {
  openai: ["minimal", "low", "medium", "high", "xhigh", "max"],
  anthropic: ["low", "medium", "high", "xhigh", "max"],
  gemini: ["minimal", "low", "medium", "high", "xhigh"],
};
```

- 一覧の引き金は `model.underlyingProviderName`。**モデル名の文字列判定は今後も入れない**
- `getSupportedReasoningEfforts(model)` が空配列を返す provider（`Bedrock` / `VertexAI` / `ollama` など）は、GUI の強度 Listbox を描画せず現状挙動を維持する
- 一覧に無い値を実モデルへ送った場合（例: gemini-2.5 に `high`）は、**送信側で絞らず API のエラーをそのまま surface させる**。モデル単位の可否判定は追加しない
- 既定値は `resolveReasoningEffort` が担う。`options.reasoning` が有効なら `options.reasoningEffort ?? "medium"` を返し、無効なら `undefined`（強度フィールド自体を送らない）

```ts
export function resolveReasoningEffort(
  options: LLMFullCompletionOptions,
): ReasoningEffort | undefined {
  if (!options.reasoning) {
    return undefined;
  }
  return options.reasoningEffort ?? "medium";
}
```

## 影響

- プラス: 一覧が1箇所で、GUI の選択肢生成と送信可否の判定が同じ関数を共有する（`ReasoningEffortSelect`、`buildReasoningCompletionOptions`、`ParallelListeners` の復元）。モデル名パターンによる分岐が増えず、上流取り込み時の衝突面を抑えられる
- マイナス: 同一 provider 内のモデル差（`gemini-2.5` が `xhigh` を拒否する等）は UI に反映されず、選択すると API エラーになる。`Bedrock` / `VertexAI` の強度は本次第で未対応（VertexAI は `geminiInstance._convertBody` を共有しているため、一覧にキーを足すだけで adapters 側の変換は既に効く）
- `none`（思考オフ）は provider ごとに表現が違う（Anthropic は `thinking` 省略、Gemini は `thinkingBudget: 0`）ため本次第は対象外。オフにしたい場合は電球トグルを使う
- テスト: `core/llm/reasoningEfforts.vitest.ts` で一覧の形、既定 `medium`、reasoning オフ時の `undefined` を検証

関連: ADR 038、ADR 040、ADR 041、ナレッジ `2026-12-05-provider別推論強度パラメータ実在形.md`
