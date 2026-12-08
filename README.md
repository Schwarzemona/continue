> [!IMPORTANT]
> このリポジトリは、日本語化およびカスタマイズされたオリジナルの[Continue](https://github.com/continuedev/continue)プロジェクトのフォークです。

## このフォークの主な機能

- 日本語へのローカライズ。
- 会話の推論フィールドreasoning_contentをデフォルトで有効化。
- VS Code拡張機能におけるインライン数式記号（$\to$）およびGFMテーブルのMarkdownレンダリングを修正。
- セッションタイトルの生成を改善。
- プロバイダーがllama.cppにおいて、思考/推論機能を有効にするため、`reasoning`オプションを`chat_template_kwargs`に自動変換。
- インデックス作成および検索のための、タスク固有の埋め込みプレフィックス（例：「chunk」および「query」）のサポートを追加。
- run_terminal_commandの承認の簡素化：ツール設定に従う。
- ツールの追加
- テレメトリー機能の完全削除
- 自動要約機能追加
- run_terminal_commandでPowerShell 7を使用するよう変更
- 推論強度を設定できるよう追加

## 必要要件

- Visual Studio Code 1.70以上
- PowerShell 7

## ライセンス

Apache 2.0 © 2023-2026 Continue Dev, Inc.

変更したファイルの一覧と通知方針は [FORK_CHANGES.md](./FORK_CHANGES.md) を参照してください（Apache License 2.0 第4条(b) に基づく通知）。
