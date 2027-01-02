# ADR 030: Continue純正テレメトリー・プロキシ依存を全削除し、web検索は自前サーバー契約へ

## 状態

受理済み（2026-12-01）。

## 背景

Continue社は買収されアップストリーム開発が終了しており、Continue社が提供していた以下サービスはすべて死んでいる。

- PostHogへのテレメトリー送信系（`DataLogger`、`devdata/log` プロトコル、`allowAnonymousTelemetry` フラグ、`isTelemetryEnabled` IDEプロトコル、`continue.telemetryEnabled` 設定）
- Continue社プロキシ（`TRIAL_PROXY_URL` の `proxy-server-blue-...run.app`）へ依存する `getHeaders`（obfuscated APIキー）、`DocsDefaultCrawler`（`/crawl-site` API）、`WebContextProvider` / `searchWeb` の検索エンドポイント
- config-yaml の `data` ブロック（`dataSchema`、`DataDestination`、`data/` スキーマ一式）と `analytics` 設定

一方、次の2機能がユーザーに利用されている。

- chat/タブ補完のトークン統計（GUI統計ページ）。これは `DevDataSqliteDb`（`~/.continue/devdataSqlite`）の**純ローカル**統計で駆動される
- agentの `searchWeb` ツールと `WebSearch`（`@`）コンテキストプロバイダ。web検索その欲しいが残っていたが、APIキーなしでは機能しない

「テレメトリーは完全削除」かつ「web検索は維持」という両立には、検索の実装差し替え方式の決定が必要だった。

## 決定

### 1. テレメトリーは層単位で分层し、送信系のみ削除

| 層                   | 内容                                                                                                                                     | 決定                               |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| 設定フラグ           | `allowAnonymousTelemetry` / `isTelemetryEnabled` / `continue.telemetryEnabled`                                                           | 削除                               |
| devdata発行          | `DataLogger`・`devdata/log` プロトコル・各種イベント発行（chatInteraction / toolUsage / editOutcome / quickEdit / autocompleteNext* 等） | 削除                               |
| 送信経路             | `PostHogHandler`・`IdeInfoService`・`getHeaders`・`deploy/contants`・config-yaml `data`（`DataDestination`）                             | 削除                               |
| トークン統計         | `DevDataSqliteDb` / `getDevDataSqliteDir` / stats系・`stats/getTokens*`・GUI統計ページ                                                   | **維持**（ローカルのみで送信なし） |
| プロキシクローリング | `DocsDefaultCrawler`（Continue社 `/crawl-site`）と `useLocalCrawling`、`DocsCrawlerType` の `"default"`                                  | 削除（Cheerio/Chromiumが代替）     |

### 2. web検索は「自前検索サーバー + provider.params.url」の自前契約へ書き換える

- 純正APIキーでのプロキシ呼び出しは全面廃止。検索サーバーはユーザーが自力で用意する
- 実装契約: `POST {url}` body `{"q": query}` → 応答 `[{title, url, desc, content}]` を core 側で `ContextItem`（`name`/`description`/`content`/`uri:{type:"url",value}`）へ変換
- URLの情報源は1箇所统一到 `getWebSearchUrl(config)`。これは `config.contextProviders` から `description.title === "web"` の provider を探し `options.url` を返す。`WebContextProvider` は `this.options.url ?? getWebSearchUrl(config)` を使い、`searchWeb` ツールも同じ関数で解決する
- url未設定時は日本語エラー（「url の設定が必要」）で失敗させる（暗黙のフォールバックなし）

### 3. 維持した周辺

- `ContinueServerClient`（config同期・埋め込みキャッシュ）は alive な自前サーバー運用があるため維持。ただし参照ゼロの `sendFeedback` は削除
- `NextEditLoggingService` / `NextEditOutcome` は next editのUI状態管理（表示・却下タイムアウト）に使うため維持（devdata送信のみ除去）
- `AcceptStatWithCompletion` 等の型・autocompleteの accept 判定ロジックは補完パイプライン管理のため維持

## 影響

- プラス: 送信先が死んでいるコード・設定・プロトコル messageが消え、`SerializedContinueConfig`/`Config`/`ContinueConfig` の型が簡素化。Zodは unrecognized key を strip するため旧 config.yaml の `data:` 残存記述はエラーにならず無視される（後方互換）
- プラス: web検索の依存が「POST {q} → 4フィールドJSON配列を返すHTTPエンドポイント」だけになり、任意の自前検索基盤（SearxNGラッパ等）を接続できる
- マイナス: url の設定なしでは `WebSearch` / `searchWeb` はエラーになる（純正キーでの動作は復活しない）。ドキュメント設定が利用者側に必要
- マイナス: devdata JSONL（prompts/completions/toolUsage等）が採れなくなり、上流統計・編集アウカム解析系の機能は使えなくなる（層4のSQLite統計のみ残存）
- 備考: `SerializedContinueInput` の `data?: History[]`（chat履歴）や `msg.data`（プロトコルpayload）は同名別物であり維持

関連: テーマファイル 2026-12-01-テレメトリー機能の完全削除.md
