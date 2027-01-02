---
name: CLI serve のローカルルール読み込みとTUI操作改善
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLI serve のローカルルール読み込みとTUI操作改善

## テーマの目的

- `cn.js serve` がローカルルールファイルを読み込めない不具合を修正する。
- `cn serve` をヘッドレス初期化から外し、対話的なTUIとして利用できるようにする。
- `serve` 起動時にTUIへ表示される初期システムプロンプトを隠す。
- システムメッセージから環境情報とGitステータスのブロックを削除する。
- ログ表示の自動スクロールを改善する。
- モデル選択とセッション選択をCLI TUIで行えるようにする。

## テーマのコンテキスト

- 対象は `extensions/cli` の `serve` コマンドである。
- `serve` は従来TUIを持たないHTTP/HTTPSサーバーであり、ユーザーの指示によりTUIを追加して全機能を一体で利用できるようにする。
- 既存の「CLIツール実装のcore完全移行」テーマとは独立した作業として開始する。

## テーマの作業計画

1. `serve` 起動時の設定・ルール読み込み経路を調査し、不具合の原因を特定する。
2. ローカルルール読み込みの修正と回帰テストを追加する。
3. `serve` に通常TUIのチャット・ログ表示・HTTPサーバーを統合する構成を設計する。
4. ログ表示の現在のスクロール仕様を調査し、自動スクロールの修正とテストを追加する。
5. モデル選択とセッション選択の既存UI・APIを調査し、`serve` のTUIで操作できるようにする。
6. 関連テスト、型チェック、Lintを実行する。

## テーマでの問題

- ローカルYAMLブロックは従来、ブロック直下のファイルしか走査せず、ネストしたYAMLが取りこぼされていた。
- Markdownルールは `invokable` が除外され、システムメッセージへ常時適用ルールだけを混入させる必要がある。
- `serve` はHTTP APIだけを提供しており、通常TUIと状態・キュー・shutdownを同期する統合が必要だった。
- セッション選択は `SessionManager` と `ChatHistoryService` を更新せず、モデル名の表示・現在モデル判定にも不整合があった。
- 長い履歴ではチャット領域のクリップを除去し、Inkのstatic outputとterminal scrollbackを活用する必要がある。
- `serve` はサービス初期化で `headless: true` が指定され、対話的なTUIを利用するモードと矛盾していた。
- `systemMessage.ts` の `<env>` と `<context name="gitStatus">` は他のコードから参照されず、削除可能なことが確認された。
- `serve` の初期履歴にLLM用システムプロンプトが入り、`MemoizedMessage` がTUIへ表示していた。
- `serve` 経由のローカルルール読み込みとTUI/HTTPの同時操作は、まだエンドツーエンド確認が残っている。
- プロンプトなしの非対話 `serve` 起動では既存の `readStdinSync()` が待ちになるため、今回の手動起動確認は完了できなかった。

## 問題に対し試行したこと

- `localBlocks.ts` にYAMLの再帰収集を追加し、ネストしたファイルの回帰テストを追加した。
- `systemMessage.ts` でMarkdownルールのfrontmatterを保持し、invokableルールをシステムメッセージから除外した。
- `serve` にTUI起動用の `serve.tui.ts` を追加し、既存セッション・ストリームcallback・SIGINTを引き渡す構成にした。
- HTTPメッセージキューに処理開始・完了イベントを追加し、TUI側で二重dequeueを避けた。
- セッション選択を `sessionSelection.ts` に分離し、選択済みセッションをactivateして履歴サービスへ初期化するようにした。
- モデル名を `name`/`model` の両形式で扱い、現在モデル判定を安定したmodel identifierで比較するようにした。
- チャット領域の `overflow="hidden"` を除去し、長い履歴での最新pending message表示を確認した。
- `serve` のサービス初期化を `headless: false` へ変更し、Onboardingは従来どおりskipする仕様を回帰テストで確認した。
- ユーザーの確認を得て、システムメッセージの環境情報・Gitステータスブロックと不要なGit実行ヘルパーやテストを削除した。
- `serve`モードのTUIでは初期のsystemメッセージだけを表示から除外し、LLM履歴には保持するよう修正した。

## このテーマで分かった情報

- 通常の `cn` は `startTUIChat()` がInk/React TUIを起動し、`serve` はExpress HTTP/HTTPSサーバーである。
- `serve` へのTUI統合では、サービスの二重初期化、既存セッションの継承、HTTP/TUIのキュー処理、shutdownの連携が必要である。
- `ModelService.getCurrentModelIndex()` は表示名だけを比較していたため、`model` identifierを優先して比較する必要がある。
- 現在の関連テストは、ローカルルール・TUI・serve起動・モデル名・セッション選択の回帰テストを含めて成功している。
- 最新のCLI全体テストは180ファイル・1881件成功（37件スキップ）、型チェック・Lint・Prettier・esbuildビルドも成功した。
- HTTPとTUIのストリーム所有権をAbortControllerで照合し、同時処理時の状態上書きを防ぐよう調整した。

## このテーマで新しく決めたこと

- 今回の作業を「CLI serve のローカルルール読み込みとTUI操作改善」という新規テーマで進める。
- ユーザーの確認により、`serve` にTUIを追加してローカルルール読み込み、ログ自動スクロール、モデル選択、セッション選択を一体で提供する範囲とする。
- TTYがない環境では従来のserver-only動作を維持し、TUI起動失敗時もHTTPサーバーを継続する。
- HTTPとTUIで同じキューを処理する場合、serve側だけがdequeueし、TUI側は状態イベントを反映する。
- `serve` は `headless: false` で初期化し、`skipOnboarding: true` を維持することで、ヘッドレス指定を外しつつ起動時のOnboardingを重複させない。
- `serve` の初期システムプロンプトはTUI表示だけを隠し、LLMへ渡す履歴やAPIの状態には残すこととした。

## テーマ完了状況

- 2026-12-31 にユーザーの指示によりテーマを完了した。
- 最終変更は関連コミットに反映済みで、型チェック・Lint・Prettier・全CLIテスト・esbuildビルドは成功している。
- 最近の関連コミットは `bec2957f1` と `9a87acb99` である。
- 実際の対話ターミナルでの `cn serve` / HTTP同時操作、セッション・モデル切替、長いストリーミング応答のスクロールは、自動テストでは部分的に確認したが、手動E2E確認は未実施として残す。
- ナレッジ「CLI serveとTUIのHTTPキュー所有権」を作成した。
- ADR 115「cn serveはHTTPと対話TUIを併走させキューのdequeueはHTTP側だけが行う」を作成した。
- 既存ナレッジ「CLIがブロックディレクトリを設定へinjectする経路」へ、YAMLブロックの再帰走査とMarkdownルール担当の境界を追記した。
