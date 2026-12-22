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
| `core/` | IDE・プラットフォーム非依存の中核ロジック | `llm/` (プロバイダ接続), `indexing/` (埋め込み・コードマップ), `context/` (context provider), `tools/` (エージェントツール), `edit/`・`diff/` (編集適用), `autocomplete/`, `commands/`, `config/` (config.yaml読込) などで構成 |
| `gui/` | React 18 + Redux Toolkit + Vite のWebview UI | Coreへの通信は `IdeMessenger`(webview protocol)経由のみ |
| `extensions/vscode/` | VS Code拡張のホスト側 | GUIとの橋渡しは `VsCodeMessenger.ts` |
| `packages/` | 共有npmライブラリ（`config-yaml`, `config-types`, `openai-adapters`, `fetch`, `terminal-security`, `llm-info`） | `core/` や `gui/` は `file:` 依存で参照するため、変更後は下流コンポーネントの再ビルドが必要 |

## 4. ビルド・テスト・リント

- 依存関係のインストールからパッケージまで: `scripts/install-dependencies.ps1` / `install-dependencies.sh`
- 型チェック: 各ディレクトリの`npm run tsc:check`
- 静的解析 (Lint): 各ディレクトリの`npm run lint`
- リントの合格条件はエラー0・警告0 (`--max-warnings 0`)。`no-explicit-any` などは許可リストファイル単位で off であり、追加の例外は eslint.config.mjs で明示する
- 整形: ルートで `npm run format` / `npm run format:check` (Prettier はルートの `.prettierignore` のみ読むため、生成物はここで除外する)
- VS Code 拡張のビルドは拡張ディレクトリの `npm run esbuild`、配布物生成は `npm run prepackage` と `npm run package` (`build` というスクリプトは存在しない)
- テスト: 各ディレクトリの`npm test`、APIキーを要するテストは環境変数`IGNORE_API_KEY_TESTS=true`でスキップする

## 5. ルール

### GUI

- 異なる画面サイズへの適応性を高めるため、`px`ではなく`rem`CSS単位を使用する
- GUI コンポーネントに外部リンクを開く機能を追加するときは、`useContext(IdeMessengerContext)`から取得した`ideMessenger`を使用して`ideMessenger.post("openUrl", url)`を使用する
- `gui`は`core`のTSソースを直接importするとViteのGUIバンドルへ実行時コードが取り込まれるため、避ける

### `core/protocol/`に新しいプロトコルメッセージを追加

- `core/protocol/`ディレクトリに新しいプロトコルメッセージを追加する際は、以下の点を確認する
  - 型が正しく定義されていること
  - webviewからcore、またはその逆のメッセージである場合、`core/protocol/passThrough.ts`に追加されていること
  - 以下のいずれかで実装されていること
    - `core/core.ts`（coreへのメッセージの場合）
    - `useWebviewListener`（guiへのメッセージの場合）
    - `VsCodeMessenger.ts`（VS Codeへのメッセージの場合）
  - 既存の他のメッセージタイプや機能と重複していないこと

### VSCode

- VSCodeコマンドマップに新しいコマンドを追加するときは、コマンドのロジックをインラインで直接定義せず、常にコマンド用の個別のヘルパー関数を作成する
- `streamInlineEdit`のような既存のコマンドのパターンに従い、コマンドマップの下にヘルパー関数を定義し、コマンドのエントリ内からそれを呼び出す
- 主要なIDE機能（ファイルの読み取り等）は`VSCodeIDE`クラスを使用して実装する
- `core/`からのコードの直接インポートは避ける
- Coreはバイナリとしてバンドルされる設計であるため、メッセージ送信には`core.invoke`を使用する
- VSCodeからCoreへ送信/リクエスト可能なコマンドの定義は`core/protocol/core.ts`を参照する
- CoreからVSCodeへ送信/リクエスト可能なコマンド/メッセージタイプの定義は`core/protocol/ide.ts`を参照する

### ライセンス通知

- マーカーや`FORK_CHANGES.md`の手書き編集はせず、.husky\pre-commitでのコミット時の自動実行に任せる
