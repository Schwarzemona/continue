---
name: chat body生成はcoreとopenai-adaptersの二経路に分かれる
copyright: © 2026 Schwarzemona All rights reserved.
---

# chat body生成はcoreとopenai-adaptersの二経路に分かれる

## 事実

- provider が chat body をどこで組み立てるかは `BaseLLM.shouldUseOpenAIAdapter("streamChat")` で決まる。true なら **openai-adapters** が組み立て、false なら **core の LLM クラス**（`convertArgs` / `_convertArgs`）が組み立てる
- 分岐の宣言は各 LLM クラスの `useOpenAIAdapterFor`。`streamChat` を含むのは `Gemini` / `VertexAI` / `Inception` / `Relace` / `Vllm` / `BedrockInference` など。一覧は `git grep -n -A7 useOpenAIAdapterFor -- core/llm/llms` で取れる
- `Anthropic` は `useOpenAIAdapterFor` を宣言しないため、Anthropic の chat は **core の `llm/llms/Anthropic.ts: convertArgs`** が実経路で、`openai-adapters/src/apis/Anthropic.ts` はこの経路では通らない
- `packages/openai-adapters/src/apis/VertexAI.ts` は Gemini 経路を共有する。adapters の Gemini 変換1箇所の修正が Gemini と Vertex AI の両方に効く
- adapter 経路で body に手を入れる箇所は2層ある:
  - `core/llm/index.ts` の `streamChat` 内、`modifyChatBody` の直前（core 側の既定値・共通フィールド注入）
  - adapters の `_convertBody` / `_convertArgs`（provider 固有情報へのマッピング本体）

```ts
// core/llm/index.ts (BaseLLM.streamChat、adapter 経路)
let body = toChatBody(messages, completionOptions, { ... });
const reasoningEffort = resolveReasoningEffort(completionOptions);
if (reasoningEffort) {
  // SDK の union よりフォーク側の強度が広いためこの位置で絞る
  body.reasoning_effort = reasoningEffort as typeof body.reasoning_effort;
}
body = this.modifyChatBody(body);
```

- openai SDK の union に無い値（`minimal` / `max` など）を送る場合、cast は `toChatBody` 直後の1箇所に集約する。adapters 側は既に `as any` を使っており、重複した cast を置かない

## 手順・パターン

- 「この provider の送信 body に効かせたい」ときは、まず対象 LLM クラスに `useOpenAIAdapterFor` があるかを確認し、実経路（core か adapters か）を決める。両方に同じ変換を書いても無害だが、**効くのは一方だけ**なので、両経路に置く場合は同じヘルパーを呼ぶ形で重複を避ける
- core 側で強度などの共通値を解決し、adapters は openai 形式の body だけを受けて固有情報へ写す、という役割分担が最も分岐が少ない
- フォーク独自フィールドを body に足す位置は `modifyChatBody` の直前。ユーザーの `modifyOpenAIChatRequest` で上書きされ得ることを前提にする

関連: ADR 040 `040-effort-mapping-in-both-core-and-adapters-paths.md`、ADR 002 `002-centralized-request-body-modification.md`、ナレッジ `2026-12-05-provider別推論強度パラメータ実在形.md`
