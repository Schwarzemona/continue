---
name: AGENTS.md
copyright: © 2026 Schwarzemona All rights reserved.
---

# プロジェクトガイド

## 1. 概要

- Continueは、AIを活用したオープンソースのコーディングエージェントです。本リポジトリは、開発が終了したオリジナルのContinueプロジェクトのフォークです。

## 2. アーキテクチャと依存関係

- 本プロジェクトはモノレポ構造を採用しており、コンポーネント間には強い依存関係があります。**VS Code 拡張機能をビルド・デプロイするには、依存する下流コンポーネントの準備が完了している必要があります。**

## 3. 主要コンポーネント

| コンポーネント       | 概要・役割                                                                                                      | 備考                                                                                                                                                                                                                           |
| :------------------- | :-------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `core/`              | IDE・プラットフォーム非依存の中核ロジック                                                                       | `llm/` (プロバイダ接続), `indexing/` (埋め込み・コードマップ), `context/` (context provider), `tools/` (エージェントツール), `edit/`・`diff/` (編集適用), `autocomplete/`, `commands/`, `config/` (config.yaml読込) などで構成 |
| `gui/`               | React 18 + Redux Toolkit + Vite のWebview UI                                                                    | Coreへの通信は `core.invoke` 経由のみ                                                                                                                                                                                          |
| `extensions/vscode/` | VS Code拡張のホスト側                                                                                           | GUIとの橋渡しは `VsCodeMessenger.ts`                                                                                                                                                                                           |
| `packages/`          | 共有npmライブラリ（`config-yaml`, `config-types`, `openai-adapters`, `fetch`, `terminal-security`, `llm-info`） | `core/` や `gui/` は `file:` 依存で参照するため、変更後は下流コンポーネントの再ビルドが必要                                                                                                                                    |

## 4. ビルド・テスト・リント

- 依存関係のインストール: `scripts/install-dependencies.ps1`（Windows）/ `install-dependencies.sh`。**このスクリプトは`npm ci`の動作を上書きしているため、依存関係を追加した後は必ず実行してください。**
- 型チェック: `continue`ルートで`npm run tsc:watch`（gui/vscode/core/binaryを並列監視）。単発チェックは各ディレクトリの`npm run tsc:check`
- コード整形: ルートで`npm run format`/ `format:check`（Prettier）。husky + lint-stagedがコミット時にPrettierを強制します。全体実行は負荷が高いため、作業中は変更ファイルだけを`npx prettier --check <files>`で確認してください。
- Fork通知の管理: `npm run fork:notice`（通知マーカーの一括付与）/ `fork:notice:check`（整合検査）/ `fork:notice:md`（`FORK_CHANGES.md`の再生成）/ `fork:notice:precommit`（staged 差分へマーカーと md を適用し stage する）。実装は`scripts/fork-notice.mjs`。pre-commit hook が `fork:notice:precommit`を実行するため、通常は手動実行不要です。CI は `fork-notice-check`ジョブでマーカー整合と `FORK_CHANGES.md`の鮮度を検出します。
- 著作権ヘッダーの付与: `npm run fork:copyright`（追加済みファイルへファイル名と著作権ヘッダーを付与）/ `fork:copyright:precommit`（staged 差分の追加ファイルへヘッダーを適用し stage する）。実装は`scripts/fork-copyright-header.mjs`。Markdownは除外されます。pre-commit hook が実行するため、通常は手動実行不要です。
- 静的解析 (Lint): ESLintは`core`・`gui`・`extensions/vscode`の各ディレクトリで実行します（`npm run lint`、coreとvscodeは`lint:fix`）。
- テストは対象ディレクトリで実行する:
  - `core`: `npm test`（Vitest）
  - `gui`: `npm test`（Vitest + Testing Library）
  - `extensions/vscode`: `npm run e2e:all`（VS Code e2e）
  - `packages/*`: `npm test`（Vitest）。単発実行は `npx vitest run`を使う
  - APIキーを要するテストは環境変数`IGNORE_API_KEY_TESTS=true`でスキップする

## 5. ルール

### GUI

- 異なる画面サイズへの適応性を高めるため、可能な限り`px`ではなく`rem`CSS単位を使用してください。
- GUI コンポーネントに外部リンクを開く機能を追加するときは、`useContext(IdeMessengerContext)`から取得した`ideMessenger`を使用して`ideMessenger.post("openUrl", url)`を使用してください。
- `gui`は`core`のTSソースを直接importするとViteのGUIバンドルへ実行時コードが取り込まれるため、避けてください。

### `core/protocol/`に新しいプロトコルメッセージを追加

`core/protocol/`ディレクトリに新しいプロトコルメッセージを追加する際は、以下の点を確認してください：

- 型が正しく定義されていること。
- webviewからcore、またはその逆のメッセージである場合、`core/protocol/passThrough.ts`に追加されていること。
- 以下のいずれかで実装されていること：
  - `core/core.ts`（coreへのメッセージの場合）
  - `useWebviewListener`（guiへのメッセージの場合）
  - `VsCodeMessenger.ts`（VS Codeへのメッセージの場合）
- 既存の他のメッセージタイプや機能と重複していないこと。

### VSCode

- VSCodeコマンドマップに新しいコマンドを追加するときは、コマンドのロジックをインラインで直接定義せず、常にコマンド用の個別のヘルパー関数を作成してください。`streamInlineEdit`のような既存のコマンドのパターンに従ってください。コマンドマップの下にヘルパー関数を定義し、コマンドのエントリ内からそれを呼び出します。
- 主要なIDE機能（ファイルの読み取り等）は`VSCodeIDE`クラスを使用して実装してください。
- `core/`からのコードの直接インポートは可能な限り避けてください。Coreはバイナリとしてバンドルされる設計であるため、メッセージ送信には`core.invoke`を使用してください。
- VSCodeからCoreへ送信/リクエスト可能なコマンドの定義は`core/protocol/core.ts`を参照してください。
- CoreからVSCodeへ送信/リクエスト可能なコマンド/メッセージタイプの定義は`core/protocol/ide.ts`を参照してください。

### ライセンス通知

- CI は`fork-notice-check`でマーカー整合と`FORK_CHANGES.md`鮮度を検査する。`bump-and-tag`はversionとlockfileの更新のみを行い、fork 通知の自動コミットは行わない（ADR 045）。ローカルではpre-commit hookが`fork:notice:precommit`を実行する（ADR 065）
- マーカーや`FORK_CHANGES.md`の手書き編集はせず、必ずスクリプトで生成する
