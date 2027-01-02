# 推論コンテキストがセッション継続時に送信されない問題

## 現象

- セッションを継続（continue）して会話を再開した際、過去の推論プロセス（`thinking` または `reasoning` ロール）が LLM に送信されない。
- その結果、モデル（特に DeepSeek-R1 などの推論モデル）が過去の思考ステップを踏まえた回答を生成できなくなる。

## 原因

- OpenAI 互換プロバイダーにおいて、推論用フィールドのサポートフラグがデフォルトで `false` に設定されているため。

## 解決策

- 使用しているプロバイダーのクラス（`core/llm/llms/OpenAI.ts` 等）において、以下のプロパティを `true` に設定する。

```typescript
protected supportsReasoningField = true;
protected supportsReasoningDetailsField = true;
protected supportsReasoningContentField = true;
```
