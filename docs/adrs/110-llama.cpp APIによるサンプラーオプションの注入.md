---
name: CLIのllama.cppサンプラー設定はopenai-adaptersのLlamaCppApiが注入する
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLIのllama.cppサンプラー設定はopenai-adaptersのLlamaCppApiが注入する

## 状態

受理済み

## 背景

CLI(`extensions/cli`)は llama.cpp を openai-adapters の `LlamaCppApi` 経由で利用するが、`createLlmApi` が `defaultCompletionOptions` を捨てていたため、`minP` / `topK` / `mirostat` がリクエスト body に届かなかった。core 側は `core/llm/llms/LlamaCpp.ts` が `completionOptions` から body へ注入する慣習が既にある。llama.cpp 固有パラメータを CLI 共通の body 変換(`getDefaultCompletionOptions`)に載せると、OpenAI など他プロバイダへも送信される懸念がある。

## 決定

- openai-adapters の `LLMConfig`(`BasePlusConfig`)に `completionOptions`(config-yaml の `completionOptionsSchema` を再利用)を追加した。
- llama.cpp 固有のサンプラー注入は `LlamaCppApi.modifyChatBody` のみが担い、`minP→min_p`、`topK→top_k`、`mirostat→mirostat` を body に注入する(未設定の項目は送らない。core と同じ慣習)。
- CLI の `createLlmApi` は `defaultCompletionOptions` をそのままアダプターへ渡す。CLI 共通の `getDefaultCompletionOptions` にはサンプラー項目を追加しない。
- config-yaml の `completionOptionsSchema` に `mirostat` を追加した(`minP` / `topK` は既存)。

## 影響

- プラス: llama.cpp 固有パラメータが他プロバイダへ漏れない。core と CLI で注入の形が揃い、設定は `defaultCompletionOptions` の camelCase で統一される。`LLMConfig` の追加は optional なので既存呼び出し側(core の `constructLlmApi` 利用箇所など)への影響は無い。
- マイナス: アダプターがモデル設定(completionOptions)を持つことになり、設定の伝達経路が 1 本増える。IDE 補完用 JSON スキーマは `generate-schema` の再生成を忘れると陳腐化する。
