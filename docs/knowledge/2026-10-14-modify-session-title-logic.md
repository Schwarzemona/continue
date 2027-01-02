# 自動セッションタイトルの生成ロジック変更

## 概要

セッションタイトルの自動生成トリガーとLLM設定を変更し、効率的かつ確実にタイトルが設定されるようにした。

## 変更点

1. **推論の抑制**: `core/util/chatDescriber.ts` において、タイトル生成用のLLMリクエストに `reasoning: false` を設定し、思考プロセス（thinking）をスキップさせるようにした。
2. **トリガーの緩和**: `extensions/cli/src/ui/hooks/useChat.stream.helpers.ts` の `onContentComplete` において、回答内容 (`content`) の有無に関わらず `generateSessionTitle` を呼び出すように変更した。これにより、ツール呼び出しのみのターンを挟んだ場合でも、その後のテキスト回答時に適切にタイトルが生成される。

## 動作

- セッションタイトルがデフォルト（未設定）である限り、assistant の各ターン終了時にタイトル生成が試行される。
- `generateSessionTitle` 内部で `assistantResponse` (回答内容) が存在する場合のみ実際にLLMが呼ばれるため、不要なAPI呼び出しは行われない。
