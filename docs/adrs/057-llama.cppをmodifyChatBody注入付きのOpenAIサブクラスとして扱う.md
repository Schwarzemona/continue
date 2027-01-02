---
name: ADR 057 - LlamaCpp は OpenAI 継承と modifyChatBody 注入で実装
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 057 - LlamaCpp は OpenAI 継承と modifyChatBody 注入で実装

## 状態

受理済み(2026-12-08)

## 背景

旧 `LlamaCpp.ts` はレガシーな llama.cpp 原生 `/completion` の `_streamComplete` のみを実装しており、`chat` / `embed` / `fim` / `listModels` を持っていなかった。一方、llama-server は OpenAI 互換の `/v1/*` エンドポイントを提供しており、`min_p` ・ `top_k` ・ `mirostat` ・ `chat_template_kwargs` といった仕様外のフィールドも body に含めればそのまま受理する。

## 決定

`class LlamaCpp extends OpenAI` とし、`static defaultOptions.apiBase = "http://127.0.0.1:8080/v1/"` で `/v1/*` 経路に統一した。llama.cpp 固有のサンプリングパラメータは `modifyChatBody` のオーバーライドによって chat body へ注入する (レガシーな `/completion` 経路は廃止)。body への拡張フィールド注入において `(body as any)` の使用を禁止し、交差型エイリアス (`ChatCompletionCreateParams & { min_p?: number; ... }`) で型付けを行う。llama.cpp 向けのハック (`chat_template_kwargs.enable_thinking` 等) は `OpenAI.ts` ではなく `LlamaCpp` クラスに実装する。openai-adapters 側の llama.cpp 既定 apiBase も同一の値に揃える。

## 影響

- プラス: `chat` / `embed` / `listModels` / `fim` の機能が基底の `OpenAI` クラスから継承される。samplers が型で表現され、`any` が排除される。core / adapters / gui / schema の apiBase が全層で統一される。
- マイナス: 従来「provider: openai で llama-server を指定する」設定で有効であった `chat_template_kwargs` の適用が外れるため、llama.cpp プロバイダへの移行が前提となる。`ChatCompletionCreateParams` は union 型 (TS2312) であるため `interface extends` は利用できず、エイリアス方式に限定される。
