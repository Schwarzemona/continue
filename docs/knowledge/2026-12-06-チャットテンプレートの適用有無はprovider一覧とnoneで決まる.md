---
name: チャットテンプレートの適用有無はprovider一覧とnoneで決まる
copyright: © 2026 Schwarzemona All rights reserved.
---

# チャットテンプレートの適用有無はprovider一覧とnoneで決まる

## 事実

- このフォークはコミット `7b6d7c5`(refactor(llm): unify prompt templates to ChatML+gpt)でチャットテンプレートを ChatML に統一した。統一後、`core/llm/autodetect.ts` の `autodetectTemplateFunction` は**モデル名を一切見ない**。
- 適用有無を決める入力はこの3つだけ:
  1. `provider` が `PROVIDER_HANDLES_TEMPLATING` に含まれる → `null`(テンプレート適用せず、サーバー側が処理)
  2. `explicitTemplate === "none"`(config で明示) → `null`
  3. それ以外 → `chatmlTemplateMessages`
- したがって OpenAI 互換 chat completions API(native messages を送る)のプロバイダが `PROVIDER_HANDLES_TEMPLATING` に未登録だと、`messages[].content` へ ChatML が適用されて誤送信になる。旧実装は `gpt` 等を含むモデル名で `undefined` を返し偶然テンプレート非適用だったが、統一でその回避が消えた。
- `autodetectTemplateType` は別関数で、利用側(`index.ts` の `renderPromptTemplate` / `countTokens.ts`)が区別する 3 クラス(`undefined`=テンプレ不要 / `"none"`=整形不要 / その他=ChatML)を返す。判定はモデル名ベース(`NO_TEMPLATE_MODEL_PATTERN`、`claude|nova|codestral`→none、残りは chatml)。
- `PROVIDER_HANDLES_TEMPLATING` に含めるべき native messages プロバイダ(2026-12-06 時点で登録済み): `openai`, `groq`, `openrouter`, `deepseek`, `xAI`, `mistral`, `lmstudio`, `cerebras`, `cometapi`, `deepinfra`, `fireworks`, `azure`, `function-network`, `inception`, `kindo`, `llamastack`, `moonshot`, `ncompass`, `ovhcloud`, `scaleway`, `siliconflow`, `text-gen-webui`, `venice`, `vllm`, `voyage` など。一覧には「inverted logic に変える」旨の TODO が残る。

## 手順・パターン

- OpenAI 互換の新プロバイダを `core/llm/llms` に追加したら、native messages を送る場合は必ず `PROVIDER_HANDLES_TEMPLATING` へ providerName を登録する。未登録だと `OpenAI-compatible*.vitest.ts` の標準テスト(`model: "gpt-4"` / `content: "hello"`)が ChatML ラップで失敗する。
- テンプレート有無のリグレッションを疑ったら `npx vitest run OpenAI-compatible` で確認する(同根の失敗が core / 非 core の両ファイルに現れる点に注意)。

関連: ADR 049 `049-openai-compatible-providers-send-native-messages-exempt-from-chatml.md`、ナレッジ `2026-12-05-chat-body生成はcoreとopenai-adaptersの二経路に分かれる.md`
