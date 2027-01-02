---
name: CLI自動圧縮後の暗黙auto-continuationが偽のcontinueを発言として履歴へ挿入していた
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLI自動圧縮後の暗黙auto-continuationが偽のcontinueを発言として履歴へ挿入していた

## 事実

- 「誰も送っていない `continue` が履歴に入り、生成中状態で止まる」現象の原因は、CLI の `streamChatResponse.ts` の `handleAutoContinuation()` であった。
- 自動圧縮が走り、かつ通常の継続条件が false になると、あえて `role: user`、`content: "continue"` を `ChatHistoryService.addUserMessage()` で履歴へ追加していた（エージェントを走らせ続けるための暗黙の継続処理）。
- セッションタイトル自動生成（`ChatDescriber.describeWithBaseLlmApi()`）が使う `user` メッセージは一時メッセージ列であり、会話履歴へは混入しない（無実）。

## 是正（2026-12-29、コミット `2755a6daf`）

- 圧縮後もユーザーを装う `continue` を履歴へ追加しない。暗黙の auto-continuation は廃止し、ツール実行などの明示的な継続条件だけを尊重する。
- 回帰テスト: `streamChatResponse.noAutoContinuation.test.ts`（圧縮後も `addUserMessage("continue")` しないことを確認）。

## 教訓

- 履歴へ「システム上の都合のユーザー発言」を注入する設計は、ユーザーから見て幽霊発言になり、UI の生成中状態と絡まって停止のように見える。継続の合図は履歴ではなく制御フローで持つ。
