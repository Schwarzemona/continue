---
name: セッションタイトル再生成の合図はtitleがNew ChatでフォールバックはgenerateTitle時のみ
copyright: © 2026 Schwarzemona All rights reserved.
---

# セッションタイトル再生成の合図はtitleがNew ChatでフォールバックはgenerateTitle時のみ

## 事実

- セッションタイトルは「`title !== "New Chat"` になると再生成対象外」になる（`chatDescriber/describe` 経由の正規生成は "New Chat" のセッションのみ走る）。つまり途中保存で "New Chat" を残すことが「後で正規生成する」ための合図
- `saveCurrentSession`（`gui/src/redux/thunks/session.ts`）のフォールバック（最初のユーザー発話から仮タイトルを作る処理）を `generateTitle: false` の保存でも適用していたため、次の経路で暫定タイトルが早期確定していた:
  - フォークのツールループ `streamResponseAfterToolCall` → `streamNormalInput` 再帰の最中に、自動圧縮前保存（`tryAutomaticCompaction`、`generateTitle: false`）が走る
  - そこで "New Chat" が消え、ターン終了時の `generateTitle: true` 保存で正規生成が二度と走らない
- 修正: フォールバックも `generateTitle === true` の保存時にのみ適用する
- 併せて `workspaceDirectory` は「`allSessionMetadata` の既存値を優先 → 無ければ `window.workspacePaths?.[0]`」の順序で解決し、窓のワークスペース変化で履歴行のフォルダ表記が書き換わるのを防ぐ

## 手順・パターン

- タイトル系ス thunk の回帰テストは `gui/src/redux/thunks/saveCurrentSessionTitle.test.ts` にパターンがある。store 生成後の state 直書き込みは RTK の immutable-check で拒否されるため、履歴やメタデータは **preloadedState 経由**で注入する（`gui/src/util/test/mockStore.ts` の `createMockStore`）

関連: ADR 003 `003-use-first-non-empty-assistant-message-for-session-title.md`、ナレッジ `2026-10-14-modify-session-title-logic.md`、テーマ `archive/2026-12-05-GUI違和感解消.md`（#7/#8）
