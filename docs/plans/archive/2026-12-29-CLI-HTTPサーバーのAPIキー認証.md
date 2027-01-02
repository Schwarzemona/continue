---
name: CLI HTTPサーバーのAPIキー認証
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLI HTTPサーバーのAPIキー認証

## テーマの目的

`cn serve` のHTTPサーバーに、APIキー認証(Bearerトークン)と安全な待ち受け設定を追加する。
外部公開時に第三者がメッセージ送信やツール承認を行える状態を解消し、かつフォーク元の挙動(既存エンドポイントの互換性)を壊さないことが目的。

## テーマのコンテキスト

- 対象は `extensions/cli/src/commands/serve.ts` が起動するExpressサーバー。
- 既存エンドポイント: `GET /state` / `POST /message` / `POST /permission` / `POST /pause` / `GET /diff` / `POST /exit`。
- 現状は認証が無く、`app.listen(port, cb)` のため全インターフェース(`0.0.0.0`相当)へバインドされている。
  -要件:
  - 既定ホスト `127.0.0.1`、既定ポート `8000`、`--host` / `--port` で変更可。
  - APIキーは環境変数 `CONTINUE_SERVE_API_KEY` のみ。引数・設定ファイル・リポジトリへ書かない。
  - `GET /health` 以外は `Authorization: Bearer <key>` 必須。失敗時は `401` + `WWW-Authenticate: Bearer` + `{"error":"unauthorized"}`。
  - 比較は `crypto.timingSafeEqual`(SHA-256でハッシュ化してから)。
  - キー未設定かつループバックのみ認証なしで起動(警告表示)。キー未設定でループバック外は起動拒否。
  - CORS無効維持、JSONボディ上限、簡易レート制限の検討、平文HTTP警告。
  - 既存パス/レスポンス形式は変更しない。新しい外部依存は追加しない。

## テーマの作業計画

1. 既存実装・テスト構成の調査(`serve.ts`、`serve.test.ts`、vitest設定、e2e/smoke-api)。
2. ネットワーク・認証ロジックを依存の軽い専用モジュール `src/commands/serve.auth.ts` へ分離。
   - ホスト/ポート解決、ループバック判定、APIキー読み取り、起動可否の判定と警告文
   - Bearer認証ミドルウェア(タイムセーフ比較、`/health` 除外)、失敗追跡による簡易レート制限
   - ヘルスチェックハンドラ、JSONボディ上限、ボディ解析エラーのJSON化
3. `serve.ts` へ組み込み(起動前に解決→不安全なバインドは即座に終了、`app.listen(port, host)`、実ホスト/ポート表示)。
4. `src/index.ts` の `serve` サブコマンドへ `--host` を追加(既定 `127.0.0.1`)。
5. テスト追加。
   - 単体: `src/commands/serve.auth.test.ts`(supertestでExpressアプリを検証)
   - 統合(e2e): `src/e2e/serve-auth.test.ts`(ビルド済みCLIを実起動して実HTTPで検証)
6. ドキュメント更新(README の `cn serve` 説明)。
7. 検証: `npm run typecheck`(tsc:check相当)、`npm run lint`、`npm run format`、`npm test`、必要なら e2e。
8. コミットせず差分確認状態で停止。

## テーマでの問題

1. **e2eスイートのタイムアウト**: `serve-auth.test.ts`(4テスト)を追加した状態で `npm run test:e2e` を実行すると、無関係な `headless-missing-prompt.test.ts` と `pipe-input-tui.test.ts` が失敗した(終了コード0・stderr空)。これは失敗ではなく、他のe2eテストの `runCLI` タイムアウト(10秒)超過だった。原因は並列実行時のプロセス負荷・メモリ圧力で、テストファイル1つ分の追加が閾値を越えたため。
2. **`.env.example` がツール側で読み書き禁止**だったため、環境変数の追記をREADMEへ回した。
3. **spec/wire-format.md の記述が古い**: 既定ポートを3000と記載、`/state` のレスポンス形が `chatHistory` であり実装(`session`)と不一致、`POST /message` の `willInterrupt` や「空メッセージで中断」は未実装、`POST /permission` と `POST /pause` が未記載、`messageType` / `isStreaming` という存在しないフィールドを説明、実装ファイルの行番号参照が壊れていた。さらに `cn remote` サブコマンドはこのフォークには存在しない(`cn --help` は ls / checks / review のみ、`serve` は hidden)。
4. **リモートモードのクライアントが `Authorization` を送っていなかった**: `useChat.remote.helpers.ts` と `useChat.helpers.ts` の fetch(`GET /state`、`POST /message`、`POST /exit`、`GET /diff`)にヘッダー付与が無く、`CONTINUE_SERVE_API_KEY` を設定するとクライアント側が401で止まる互換性の欠落を見付けた。

## 問題に対し試行したこと

- e2e失敗の切り分け: `git stash` + 再ビルドでベースラインを実行 → 両テストは単独でもベースラインでも成功。自分の新テストファイル追加が負荷原因と特定。
- `serve-auth.test.ts` のテストを1つ(`serve --help` 確認)削除し、 spawn 数を4→3へ削減。`--host` / `--port` のフラグ解析はカスタムポート指定テストと起動拒否テストで担保できるため、重複を省いた。
- 削減後、`npm run test:e2e` を2回連続実行して16ファイルすべて成功(65テスト)を確認。
- クライアント側の認証欠落は、`serve.auth.ts` に `bearerAuthHeaders()`(同じ環境変数を読み、キーがあれば `Authorization: Bearer` を返す)を追加し、リモートモードの fetch 全7箇所に適用して解消した。単体テストでキーなし・空白・設定済みの3ケースを検証。
- spec/wire-format.md は実装突き合わせ後に全面的書き換え。行番号参照をやめ、ファイルパスと シンボル名(`serve()`、`getCompleteStateSnapshot`、`ServerState` など)で参照する方式へ変更した。

## このテーマで分かった情報

- `serve.ts` をimportするとcore依存ツリーごと読み込まれるためテストが遅い(`serve.test.ts` は120秒タイムアウト指定)。→ 認証ロジックはcoreをimportしない独立モジュールに置き、高速にテストできる(27テストで0.4秒)。
- スモークテスト(`src/smoke-api/serve-anthropic.test.ts`)は起動ログの `Server started` 文字列を待っている。→ 起動メッセージの前置きは維持する必要がある。
- `express.json()` の既定上限は100kbで、既存実装は暗黙の既定値に頼っていた。
- e2eテスト(`vitest.e2e.config.ts`)は `dist/cn.js` のビルド済み成果物を使い、既定の `npm test` では実行されない(`**/e2e/**` を除外)。e2eは `npm run build` 後の実行が前提。
- e2eスイートは各テストがCLIプロセス(14MBバンドル)を起動するため、この環境(16CPU・空きメモリ約3.4GB)では並列度が上がるとタイムアウトで不安定化する。`npm run build` 直後に e2e を走らせても、ビルドのディスク/CPU負荷で `headless-missing-prompt` と `pipe-input-tui` が10秒タイムアウトに陥る(単独実行では常に成功)。
- `env.ts` は `dotenv.config()` でカレントディレクトリの `.env` を process.env へ読み込む。`CONTINUE_SERVE_API_KEY` を `.env` に置くと認証が有効になるため、運用上の注意として扱う。
- 従来実装は `app.listen(port, cb)` で全インターフェースへバインドしていた。既定を `127.0.0.1` に変更したことは既存外部公開運用(devbox control plane はアウトバウンドのストレージ同期のみで、serve へHTTP接続しない)へ影響しないことを `docs/storage-sync.md` と `devbox-entrypoint.md` で確認した。

## このテーマで新しく決めたこと

- サーバーの認証・待ち受け制御は `extensions/cli/src/commands/serve.auth.ts` に集約する(core・サービスコンテナをimportしない。テスト高速化と責任範囲の明確化)。
- 既定バインドは `127.0.0.1:8000`。ループバック外へバインドするには `CONTINUE_SERVE_API_KEY` が必須(未設定なら起動拒否)。
- `GET /health` は認証不要の唯一エンドポイントとし、`{"ok":true}` のみを返す。
- ミドルウェア順序は「health → ベアラ認証 → JSONボディ解析(1MB上限)」。認証失敗時にボディを解析させず、401を優先する。
- 認証失敗のレート制限は外部依存を持たず、プロセス内スライディングウィンドウ(既定 60秒/10回、送信元IP基準)で実装する。
- APIキーの診断ログは method・path・失敗回数だけが渡される `onAuthFailure` レポータ経由とし、キーやヘッダーを渡さない。
- クライアントがサーバーと同じ環境変数 `CONTINUE_SERVE_API_KEY` を読み、`bearerAuthHeaders()` で `Authorization` ヘッダーを組み立てる(トークンをコマンドライン引数にしない方針はクライアント側にも適用)。
- spec の実装ファイル参照は行番号を書かず、パスとシンボル名で書く(行番号はすぐに腐るため)。
- マーカーと `FORK_CHANGES.md` は触らず、コミット時のhuskyフックに委ねる(新規ファイルの手書きマーカー追加もしない)。
