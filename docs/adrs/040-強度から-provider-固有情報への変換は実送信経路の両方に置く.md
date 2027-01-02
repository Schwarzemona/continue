---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 040: 強度から provider 固有情報への変換は実送信経路の両方に置く

## 状態

受理済み（2026-12-05）

## 背景

強度を body へ反映する箇所は、provider が chat body を組み立てる場所によって2つある（詳細はナレッジ `2026-12-05-chat-body生成はcoreとopenai-adaptersの二経路に分かれる.md`）:

- openai-adapters 経路: `Gemini` / `VertexAI` / `Inception` / `Relace` / `Vllm` など。core は openai 形式の body を渡すだけで、固有情報への変換は adapters が行う
- core 経路: `Anthropic`（`llm/llms/Anthropic.ts: convertArgs`）や OpenAI の Responses API 変換（`llm/llms/OpenAI.ts: _convertArgsResponses`）は core が直接 body を組み立てる

以前は強度が `"medium"` のハードコードだったため、`BaseLLM.streamChat` の adapter 注入・`OpenAI._convertArgs`・`OpenAI._convertArgsResponses` の3箇所に同じ値が散在していた。どちらか一方だけを変換場所にすると、もう一方の経路の provider で設定が黙って無視される。

## 決定

### 1. 強度の解決は core の1本のヘルパーに集約する

`core/llm/reasoningEfforts.ts` の `resolveReasoningEffort(options)` が「推論が有効なら強度（未設定なら `medium`）、無効なら `undefined`」を返す。既定値の直書きは全経路から削除する。

### 2. openai 形式の body への注入は `BaseLLM.streamChat` の adapter 分岐内

```ts
// core/llm/index.ts
body = this.modifyChatBody(body); // の直前
const reasoningEffort = resolveReasoningEffort(completionOptions);
if (reasoningEffort) {
  body.reasoning_effort = reasoningEffort as typeof body.reasoning_effort;
}
```

### 3. provider 固有情報への変換は body を組み立てる側にそれぞれ置く

| 経路                                               | 変換                                                                                                   |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `openai-adapters/src/apis/Gemini.ts: _convertBody` | `generationConfig.thinkingConfig = { includeThoughts: true, thinkingLevel: oaiBody.reasoning_effort }` |
| `core/llm/llms/OpenAI.ts: _convertArgs`            | `finalOptions.reasoning_effort = 強度`                                                                 |
| `core/llm/llms/OpenAI.ts: _convertArgsResponses`   | `reasoning.effort = resolveReasoningEffort(options) ?? "medium"`                                       |
| `core/llm/llms/Anthropic.ts: convertArgs`          | `thinking` と `output_config.effort`（ADR 041）                                                        |

- Gemini の `_convertBody` は `VertexAIApi` が共有する（`this.geminiInstance._convertBody(oaiBody, isV1API, false)`）。Gemini 1箇所で Gemini と Vertex AI の両方に効く
- adapters 側は openai 形式の `reasoning_effort` を参照するだけにとどめ、強度の既定値や provider 一覧を adapters に重複定義しない
- SDK の union よりフォークの強度が広い場合の cast は core 側の注入箇所に集約する。adapters 側で再 cast しない

## 影響

- プラス: 既存のハードコード3箇所が消え、既定値の変更は `resolveReasoningEffort` 1箇所で済む。両経路に足場があるため「設定したのに送られない provider」が生まれない。Vertex AI の Gemini モデルは adapters の変換だけでフォローされる
- マイナス: 同じ強度という概念が2パッケージにまたがるため、provider を追加するときは core と adapters の両方を確認する必要がある。`packages/openai-adapters` は `file:` 依存なので、変更後は core / gui の再ビルドが必須
- 実経路の特定手順（`useOpenAIAdapterFor` を grep して core か adapters か決める）をナレッジへ残す
- テスト: `core/llm/reasoningEfforts.vitest.ts`（新規）、`core/llm/llms/OpenAI.vitest.ts`、`packages/openai-adapters/src/apis/Gemini.test.ts` で変換結果を検証

関連: ADR 039、ADR 041、ADR 002、ナレッジ `2026-12-05-chat-body生成はcoreとopenai-adaptersの二経路に分かれる.md`
