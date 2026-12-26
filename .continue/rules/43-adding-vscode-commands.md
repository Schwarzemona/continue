---
name: 43-adding-vscode-commands
globs:
  - "**/extensions/vscode/src/**/*.ts"
description: extensions/vscode/ 配下、特にgetCommandsMap（コマンドマップ）へ新しいコマンドを追加するときの決まり事。
alwaysApply: false
---

# 43-adding-vscode-commands

- コマンドマップ（`extensions/vscode/src/commands.ts` の `getCommandsMap`）に新しいコマンドを追加するとき、コマンドのロジックをインラインで直接定義せず、常にコマンド用の個別のヘルパー関数を作成する
- `streamInlineEdit` のような既存コマンドのパターンに従い、ヘルパー関数はコマンドマップの下に定義し、コマンドのエントリ内からそれを呼び出す
- 主要な IDE 機能（ファイルの読み取り等）は `VSCodeIDE` クラスを使用して実装する
- `core/` からのコードの直接インポートは避ける
- Core はバイナリとしてバンドルされる設計であるため、メッセージ送信には `core.invoke` を使用する
- VS Code から Core へ送信/リクエスト可能なコマンドの定義は `core/protocol/core.ts` を参照する
- Core から VS Code へ送信/リクエスト可能なコマンド/メッセージタイプの定義は `core/protocol/ide.ts` を参照する
