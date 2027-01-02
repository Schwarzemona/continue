---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 037: 会話要約生成に固定の system プロンプトを付与する

## 状態

受理済み（2026-12-03）

## 背景

`core/util/conversationCompaction.ts` の `compactConversation` は、要約指示 `compactionPrompt` を**ユーザーメッセージ 1 個**として渡すだけで、`messages` に `role: "system"` を含まなかった。`streamChat` は渡された messages をそのまま使うため、provider が暗黙に system を付けることもなく、要約モデルは「自分が要約機能である」「示される会話は履歴であり、末尾の依頼まで通常会話である」という役割付けなしに生成していた。

ユーザーから「`assistant は continue の要約機能です。これから示す会話は今までの会話で、要約の依頼まで通常の会話です。` のような一文を固定で付けたい」という要求があった。設定化（`experimental.summarySystemPrompt` 等）かコード固定かの選択肢の中で **案 A（コード固定）** が選ばれた。

## 決定

### 1. `compactConversation` の streamChat 先頭に固定 system メッセージを置く

```ts
const systemPrompt = {
  role: "system" as const,
  content:
    "assistant は Continue の要約機能です。これから示す会話は今までの会話で、要約依頼まで通常の会話です。",
};

for await (const chunk of currentModel.streamChat(
  [systemPrompt, ...messages, compactionPrompt],
  signal,
)) {
```

- 既存 summary の前置（`messages.unshift` の user 化）よりさらに先に system が入り、順序は `{ system, (旧 summary user)?, history..., compactionPrompt user }`
- 手動圧縮（`ResponseActions`）も自動圧縮（`tryAutomaticCompaction`）も同じ `compactConversation` を通るため、両方に効く
- 設定項目は追加しない（変更に再ビルドを要する固定値）
- rules の `alwaysApply` は `getSystemMessageWithRules` 経由で通常チャットの system にのみ合成され、要約呼び出しには無関係である点も確認済み

### 使用モデル

要約には `selectedModelByRole.chat` が使われる（`conversation/compact` ハンドラで決定）。`summarize` role は現状この経路では使われない。

## 影響

- プラス: 要約の語り口（三人称・客観記述）が安定し、履歴内の「assistant」発言と要約者の役割の混同を防ぐ。設定を増加させることなく全ユーザーに一律の挙動を適用できる
- マイナス: 文言変更のたびに再ビルドが必要。上流取り込み時に `conversationCompaction.ts` の乖離（divergence）が 1 ブロック増える
- テスト: `conversationCompaction.vitest.ts` 4 件（新規: `streamChat` 受信の先頭が system で文言 `Continue の要約機能` を含むこと、末尾が user の要約依頼であること）が通過
