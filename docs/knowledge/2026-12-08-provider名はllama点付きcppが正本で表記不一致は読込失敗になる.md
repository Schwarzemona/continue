---
name: provider名は"llama.cpp"が正本で表記不一致は読込失敗になる
copyright: © 2026 Schwarzemona All rights reserved.
---

# provider名は"llama.cpp"が正本で表記不一致は読込失敗になる

このフォークで採用中の llama.cpp プロバイダの provider 名は `core/llm/llms/LlamaCpp.ts` の `static providerName = "llama.cpp"`（スペース・ドット付き）が正本である。

## 罠

- `"llamacpp"` や `"llama-cpp"` と書くと、core のモデル生成は `LLMClasses.find((llm) => llm.providerName === provider)` に一致せず、そのモデルは無言で読み込み落ちする。
- `continue/packages/config-yaml` の `schemas/models.ts` は `provider: z.string()`（自由文字列）であり、スキーマ段階では誤記を捕捉できない。列挙 union は config-types / config-yaml のどこにも存在しない。
- `extensions/vscode/config_schema.json`（レガシー config.json 用 IntelliSense スキーマ）に別表記の enum を残すと、補完で選べてしまい事故る。

## 統一箇所（2026-12 時点）

- core: `LlamaCpp.providerName` / `LLMClasses`
- packages/openai-adapters: `constructLlmApi` の switch と `LLMConfigSchema` 分岐（既定 apiBase は `http://127.0.0.1:8080/v1/`）
- gui: `pages/AddNewModel/configs/providers.ts`
- vscode: `config_schema.json` の provider enum、`tabAutocompleteModel` 既定（`provider: llama.cpp` / `model: qwen2.5-coder-1.5b-instruct`）

## 確認方法

設定の provider 文字列は `core/llm/index.ts` の解決まで検証されない。表記を疑ったら `grep "providerName" core/llm/llms` で正本を一覧化する。
