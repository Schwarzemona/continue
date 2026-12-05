---
name: AGENTS.md
copyright: © 2026 Schwarzemona All rights reserved.
---

# プロジェクトガイド

## 1. 概要

- Continueは、AIを活用したオープンソースのコーディングエージェントです。本リポジトリは、開発が終了したオリジナルのContinueプロジェクトのフォークです。
- Apache License 2.0 の通知は `FORK_CHANGES.md`（変更一覧）とファイル先頭の通知マーカーで管理します。詳細は 5. ルールの「ライセンス通知」を参照してください。

## 2. アーキテクチャと依存関係

- 本プロジェクトはモノレポ構造を採用しており、コンポーネント間には強い依存関係があります。**VS Code 拡張機能をビルド・デプロイするには、依存する下流コンポーネントの準備が完了している必要があります。**

## 3. 主要コンポーネント

- `core/`: IDE・プラットフォーム非依存の中核ロジック。`llm/`(プロバイダ接続)、`indexing/`(埋め込み・コードマップ)、`context/`(context provider)、`tools/`(エージェントツール)、`edit/`・`diff/`(編集適用)、`autocomplete/`、`commands/`、`config/`(config.yaml読込)などに大別される
- `gui/`: React 18 + Redux Toolkit + Vite のWebview UI。Coreへの通信は`core.invoke`経由のみ
- `continue/extensions/vscode/`: VS Code拡張のホスト側。GUIとの橋渡しは`VsCodeMessenger.ts`
- `continue/packages/`: 共有npmライブラリ（`config-yaml`, `config-types`, `openai-adapters`, `fetch`, `terminal-security`, `llm-info`, `continue-sdk`）。core/guiは`file:`依存で参照するため、これらの変更は下流の再ビルドを要する

## 4. ビルド・テスト・リント

- 依存インストール: `scripts/install-dependencies.ps1`（Windows）/ `install-dependencies.sh`。**これは`npm ci`を上書きするため、依存の追加後はこの実行が必須**
- 型チェック: `continue`ルートで`npm run tsc:watch`（gui/vscode/core/binaryを並列監視）。単発チェックは各ディレクトリの`npm run tsc:check`
- 整形: ルートで`npm run format` / `format:check`（Prettier）。husky + lint-stagedがコミット時にPrettierを強制する。全体実行は重いため、作業中は変更ファイルだけを`npx prettier --check <files>`で確認する
- 通知: `npm run fork:notice`（通知マーカーの一括付与）/ `fork:notice:check`（整合検査）/ `fork:notice:md`（`FORK_CHANGES.md`の再生成）。実装は`scripts/fork-notice.mjs`
- リント: ESLintは`core`・`gui`・`extensions/vscode`の各ディレクトリで実行（`npm run lint`、coreとvscodeは`lint:fix`）
- テストは対象ディレクトリで実行する:
  - `core`: `npm test`（Jest）と `npm run vitest`（Vitest）の両方を使う
  - `gui`: `npm test`（Vitest + Testing Library）
  - `extensions/vscode`: `npm run e2e:all`（VS Code e2e）
  - `packages/*`: `npm test`（vitest または jest のいずれか）。`packages/openai-adapters` の `npm test` は vitest が watch モードで起動するため、単発実行は `npx vitest run` を使う
  - APIキーを要するテストは環境変数`IGNORE_API_KEY_TESTS=true`でスキップする

## 5. ルール

### アンチAIスロップ

**コードにおける AI スロップの定義:**

1. **過度に冗長なコメント** - コードが何を行っているかをそのまま言い換えているだけのコメント（例: `counter++` の上に `// increment counter by 1` と書く）
2. **過剰な防御的プログラミング** - 実質的な安全性を提供することなく、ロジックを煩雑にする不必要な null チェック、try-catch、またはバリデーション
3. **冗長な型注釈** - 言語やコンパイラによって既に推論されている型宣言
4. **ボイラープレートの爆発** - 単純な式で済むような些細な操作のために、個別のクラス/関数/ファイルを作成すること
5. **過剰な抽象化** - 単一の実装しかないインターフェース、1つのものしか作成しないファクトリ、2つの選択肢のためのストラテジーパターン
6. **意図を不明瞭にする冗長な変数名** - 例: `isAuthenticated` の代わりに `currentUserAuthenticationStatusBoolean` を使用する
7. **不必要な中間変数** - 単にステップを「ドキュメント化」するためだけに、次の行で一度だけ使用される変数
8. **繰り返されるエラーハンドリング** - 集約できるはずの try-catch ブロックのコピー＆ペースト
9. **中身のないドキュメント** - 関数のシグネチャ以上の情報を何も追加しない JSDoc/docstring
10. **「念のため」のコード** - 未使用のパラメータ、デッドコードパス、または仮定上の将来のニーズのために構築された機能

**目標:** コードは簡潔で読みやすく、必要以上に複雑であってはなりません。機能ではなく、儀式的な部分を取り除いてください。

### GUI

- スケーラビリティを確保するため、可能な限り `px` ではなく `rem` CSS 単位を使用するようにしてください。
- GUI コンポーネントに外部リンクを開く機能を追加するときは、`useContext(IdeMessengerContext)` から取得した `ideMessenger` を使用して `ideMessenger.post("openUrl", url)` を使用してください。
- `gui` は `core` の TS ソースを直接 import すると Vite の GUI バンドルへ実行時コードが取り込まれる。

### `core/protocol/`に新しいプロトコルメッセージを追加

`core/protocol/` ディレクトリに新しいプロトコルメッセージを追加する際は、以下の点を確認してください：

- 型が正しく定義されていること。
- webviewからcore、またはその逆のメッセージである場合、`core/protocol/passThrough.ts` に追加されていること。
- 以下のいずれかで実装されていること：
  - `core/core.ts`（coreへのメッセージの場合）
  - `useWebviewListener`（guiへのメッセージの場合）
  - `VsCodeMessenger.ts`（VS Codeへのメッセージの場合）
  - `IdeProtocolClient.kt`（JetBrainsへのメッセージの場合）
- 既存の他のメッセージタイプや機能と重複していないこと。

### VSCode

- VSCodeコマンドマップに新しいコマンドを追加するときは、コマンドロジックをインラインで定義するのではなく、常にコマンド用の個別のヘルパー関数を作成してください。`streamInlineEdit` のような既存のコマンドのパターンに従ってください - コマンドマップの下にヘルパー関数を定義し、コマンドのエントリ内からそれを呼び出します。
- 主要なIDE機能（ファイルの読み取り等）は `VSCodeIDE` クラスを使用して実装してください。
- `core/` からのコードの直接インポートは可能な限り避けてください。Coreはバイナリとしてバンドルされる設計であるため、メッセージ送信には `core.invoke` を使用してください。
- VS CodeからCoreへ送信/リクエスト可能なコマンドの定義は `core/protocol/core.ts` を参照してください。
- CoreからVS Codeへ送信/リクエスト可能なコマンド/メッセージタイプの定義は `core/protocol/ide.ts` を参照してください。

### ライセンス通知（Apache License 2.0 第4条(b)）

- 変更したソースファイル先頭の通知マーカーは `scripts/fork-notice.mjs` が管理します。**手作業で追加・削除・文言変更をしないでください**。文言は同スクリプトの `MARKER_TEXT` 定数のみで変更します。
- マーカーを付与するのは**上流に対して変更・リネームしたファイルのみ**です。フォークで新規作成したファイル、`core/vendor/**`、バンドル済みの生成物には付与せず、`FORK_CHANGES.md` の一覧で通知します。
- `FORK_CHANGES.md` の sentinel（`<!-- fork-notice:generated -->`）より下は機械生成です。手で編集せず、`npm run fork:notice:md` で再生成します。
- ファイルの追加・削除・リネームを伴う変更の後は、`node scripts/fork-notice.mjs --dry-run` で件数を確認してから適用し、`npm run fork:notice:check` が `offenders=0` を返すことをもって完了とします。
- 差分の基準点は `git merge-base HEAD origin/main` で解決します（上流は `origin/main` へミラーされている）。マージコミットのメッセージ検索で基準点を探してはいけません。削除件数の異常な増減は基準点の誤りを示します。
- 誤って付与したマーカーは `node scripts/fork-notice.mjs --revert` で全除去してから、再適用します。
