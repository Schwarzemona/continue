---
name: CLIの推論強度はModelService状態とresolveReasoningEffortで解決される
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLIの推論強度はModelService状態とresolveReasoningEffortで解決される

## 状態は ModelServiceState.reasoningEffort(初期値 "medium")

- 型は `CliReasoningEffort = ReasoningEffort | "none"`(`extensions/cli/src/services/types.ts`)。null・未設定概念はなし
- 変更は `/reasoning_effort <値>` → `services.model.setReasoningEffort()`。セッションスコープ(永続化しない、reset 概念もない)
- `getSupportedReasoningEfforts({underlyingProviderName})`(core/llm/reasoningEfforts.ts)で provider 別一覧を取得し、コマンド一覧には "none" を前置する

## 送信解決は streamChatResponse.resolveReasoningEffort

`extensions/cli/src/stream/streamChatResponse.ts` の body は**常に** `reasoning_effort` を含む:

1. ModelService 準備済みなら `getState().reasoningEffort` をそのまま(通常系)
2. 未準備時のフォールバックのみ yaml を緩く読む: `defaultCompletionOptions.reasoningEffort` > `reasoning:false → "none"` > `"medium"`

## "none" は強制OFF(アダプタが変換)

CLI は `reasoning_effort: "none"` をそのまま送り、アダプタが provider 固有の無効化へ変換する:

| provider  | "none" の変換                                                          |
| --------- | ---------------------------------------------------------------------- |
| llama.cpp | `chat_template_kwargs:{enable_thinking:false}` + reasoning_effort 削除 |
| Anthropic | `thinking:{type:"disabled"}`                                           |
| Gemini    | `thinkingConfig:{includeThoughts:false, thinkingBudget:0}`             |

強度指定時は ON 系(llama.cpp: kwargs+effort / Anthropic: adaptive+output_config.effort / Gemini: thinkingLevel 透過)。既定 `medium` は全 provider 一覧内(llama.cpp: minimal〜max、gemini: minimal〜xhigh、anthropic: low〜max)。

## 実装の罠

- `getSubagentModels` の `.map()` 内で `reasoningEffort: "medium"` と書くとリテラルが `string` に拡幅され `ModelServiceState` への代入が壊れる。`"medium" as const` が必須
- openai-adapters は `file:` 依存で main/types が dist を指すため、CLI の tsc/vitest に反映するには `npm run build` が必要

## 関連

- ADR 039(強度一覧は provider 別静的マップ)/ 040(core と adapters 両経路のマッピング)/ 109
- ナレッジ「llama.cppのreasoning_contentチャンネルとchat_template_kwargs」
