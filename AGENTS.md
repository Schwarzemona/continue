---
name: AGENTS.md
copyright: © 2026 Schwarzemona All rights reserved.
---

# プロジェクトガイド

## 1. 概要

- 本リポジトリは、開発が終了したオリジナルのContinueプロジェクトのフォークです

## 2. アーキテクチャと依存関係

- 本プロジェクトはモノレポ構造を採用しており、コンポーネント間には強い依存関係がある
- **VS Code 拡張機能をビルド・デプロイするには、依存する下流コンポーネントの準備が完了している必要がある**

## 3. 主要コンポーネント

| コンポーネント | 概要・役割 | 備考 |
| :--- | :--- | :--- |
| `core/` | IDE・プラットフォーム非依存の中核ロジック | `llm/`(プロバイダ接続)、`tools/`(エージェントツール)、`edit/`・`diff/`(編集適用)などで構成 |
| `gui/` | React 18 + Redux Toolkit + Vite のWebview UI | Coreへの通信は`IdeMessenger`(webview protocol)経由のみ |
| `extensions/vscode/` | VS Code拡張のホスト側 | GUIとの橋渡しは`VsCodeMessenger.ts` |
| `packages/` | 共有npmライブラリ | `core/`や`gui/`は`file:`依存で参照 |

## 4. ビルド・テスト・リント

- 依存関係のインストールからパッケージまで: `scripts/install-dependencies.ps1`/`install-dependencies.sh`
- 型チェック: 各ディレクトリの`npm run tsc:check`
- 静的解析 (Lint): 各ディレクトリの`npm run lint`
- 整形: ルートで`npm run format`/`npm run format:check`
- VS Code拡張のビルドは拡張ディレクトリの`npm run esbuild`、配布物生成は`npm run prepackage`と`npm run package`
- テスト: 各ディレクトリの`npm test`、APIキーを要するテストは環境変数`IGNORE_API_KEY_TESTS=true`でスキップする

## 5. 備考

- マーカーや`FORK_CHANGES.md`の手書き編集はせず、.husky\pre-commitでのコミット時の自動実行に任せる
- `.continue/adrs`、`.continue/knowledge`、`.continue/themes`はGit管理対象外
