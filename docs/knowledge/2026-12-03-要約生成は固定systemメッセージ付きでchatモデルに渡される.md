---
name: 要約生成は固定 system メッセージ付きで chat モデルに渡される
copyright: © 2026 Schwarzemona All rights reserved.
---

# 要約生成は固定 system メッセージ付きで chat モデルに渡される

## 事実

- 会話要約は `core/util/conversationCompaction.ts` の `compactConversation` が生成する。`streamChat` に渡るのは

  ```
  [ system(固定の役割付け), (旧 summary があれば user として前置), history..., compactionPrompt(user) ]
  ```

- 使用モデルは `selectedModelByRole.chat`（`core/core.ts` の `conversation/compact` ハンドラで決定）。`summarize` role はこの経路では使われない
- 手動圧縮（`ResponseActions` → `useCompactConversation`）も自動圧縮（`tryAutomaticCompaction`）も同じ `compactConversation` を経由する。呼び出し元を変えても system プロンプトは必ず付く
- rules の `alwaysApply` は `getSystemMessageWithRules` で**通常チャットの system にのみ**合成される。要約呼び出しに rules は影響しない
- `streamChat` は messages をそのまま使うため、provider 側が暗黙に system を追加することはない（追加するなら呼び出し側で明記するしかない）

## 手順・パターン

- 要約の指示・文言を変える場所はどこかの判定:
  - 指示プロンプト（要約依頼本文）→ `compactionPrompt`（`conversationCompaction.ts`、日本語化済み）
  - 役割付け →冒頭の `systemPrompt`（ADR 037 で固定追加）
  - 使用モデル → chat role の選択
- 要約依頼の message 構成を回すテストは `streamChat` を渡された messages を capture して先頭/末尾の role をアサートする（`conversationCompaction.vitest.ts` の 4 件目がテンプレ）

## 副次知見

- cutoff（summary carrier）の role は問われない（ADR 036）。carrier 項目は compile 時に除外されるが、role "tool" の項目は `constructMessages` が元々スキップし tool 出力は親 assistant の `toolCallStates` から再注入されるため、どの role が carrier でも API は破綻しない
- cutoff の直後だけを tool から守ればよい理由は上記の再注入機構。tool 項目自身の content は context に載らない

関連: ADR 036 `036-compact-cutoff-role-restriction-removed-and-summary-rendered-for-all-roles.md`、ADR 037 `037-compaction-calls-carry-fixed-system-prompt.md`
