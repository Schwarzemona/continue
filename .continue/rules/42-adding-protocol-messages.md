---
name: 42-adding-protocol-messages
globs:
  - "**/core/protocol/**/*.ts"
  - "**/core/core.ts"
  - "**/extensions/vscode/src/extension/VsCodeMessenger.ts"
description: core/protocol/に新しいプロトコルメッセージ（型）を追加・変更するときの確認手順。
alwaysApply: false
---

# 42-adding-protocol-messages

`core/protocol/` に新しいプロトコルメッセージを追加・変更するときは、次をすべて確認する。

- 型が正しく定義されていること（送信方向に応じた `core/protocol` の該当ファイルに置く）
- webview から core、またはその逆のメッセージである場合は `core/protocol/passThrough.ts` に追加されていること
- 以下のいずれかで実装されていること
  - `core/core.ts`（core へのメッセージの場合）
  - `useWebviewListener`（gui へのメッセージの場合）
  - `extensions/vscode/src/extension/VsCodeMessenger.ts`（VS Code へのメッセージの場合）
- 既存の他のメッセージタイプや機能と重複していないこと（追加前に既存のメッセージ名を検索して確認する）
