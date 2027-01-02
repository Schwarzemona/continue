# ツール定義の重複問題 (Tool Definition Duplication in Request Body)

## 問題の概要

LLMへのAPIリクエストを構築する際、ツール定義（`tools`）がルートレベルのプロパティとして存在するだけでなく、`requestBody` プロパティの中にも重複して含まれてしまう不具合が発生している。

## 発生メカニズム

調査の結果、以下のプロセスを経て重複が発生していることが判明した。

1.  **ツール定義の生成**: `core/llm/openaiTypeConverters.ts` の `toChatBody` 関数において、`options.tools` が指定されている場合、返される `ChatCompletionCreateParams` オブジェクトの `tools` プロパティにツール定義が格納される。
2.  **リクエストのラップ**: `core/llm/index.ts` の `streamChat` などのメソッド内で、生成された `body` オブジェクトを `requestBody` というキーを持つ新しいオブジェクトの一部として使用している。
3.  **重複の発生**: この際、ルートレベルの `tools`（`options.tools` 由来）と、`requestBody` 内の `tools`（`body.tools` 由来）が同時にリクエストに含まれる。

### 発生しているJSON構造の例

```json
{
  "tools": [ ... ], // (A) ルートレベル
  "requestBody": {
    "messages": [ ... ],
    "tools": [ ... ] // (B) body から引き継がれた重複分
  }
}
```

## 対策案

`requestBody` にオブジェクトを代入する前に、`tools` プロパティを明示的に除外する。

**修正イメージ (`core/llm/index.ts` 等):**

```typescript
// 修正前
requestBody: body,

// 修正後
requestBody: {
  ...body,
  tools: undefined, // toolsを除外して重複を防ぐ
},
```

## 関連ファイル

- `core/llm/index.ts`
- `core/llm/openaiTypeConverters.ts`
