# 拡張機能識別子の変更

著者の変更に伴い、プロジェクト内で使用されていた識別子が `continue.continue` から `schwarzemona.continue` に変更されました。

## 変更内容

- **拡張機能 ID**: `continue.continue` $\rightarrow$ `schwarzemona.continue`
- **ビュー ID**:
  - `continue.continueGUIView` $\rightarrow$ `schwarzemona.continueGUIView`
  - `continue.continueConsoleView` $\rightarrow$ `schwarzemona.continueConsoleView`
- **サブメニュー ID**: `continue.continueSubMenu` $\rightarrow$ `schwarzemona.continueSubMenu`
- **出力チャンネル識別子**: `output:extension-output-Continue.continue` $\rightarrow$ `output:extension-output-schwarzemona.continue`
- **秘密ストレージキー**: `dev.continue.continue` $\rightarrow$ `dev.schwarzemona.continue`

## 影響範囲

- `package.json`
- VS Code 拡張機能のプロバイダー実装
- コマンド実行ロジック
- E2E テスト
- インストールスクリプト (`oneper`)
