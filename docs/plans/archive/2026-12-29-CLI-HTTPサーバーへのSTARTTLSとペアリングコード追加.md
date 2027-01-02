---
name: CLI HTTPサーバーへのSTARTTLSとペアリングコード追加
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLI HTTPサーバーへのSTARTTLSとペアリングコード追加

## テーマの目的

`cn serve` に、STARTTLS方式のTLSアップグレード(平文HTTPでアップグレード要求 → 同じソケット上でTLSハンドシェイク → 以降は通常のHTTPS)と、ペアリングコードによる一時セッション認証を追加する。
既存のAPIキー認証、`GET /health`、待ち受けホスト指定、証明書ファイルによるHTTPS対応は維持する。

動機は外部クライアントの出口経路で、最初からHTTPSで接続すると自己署名証明書の検証まで通らない環境があること。平文でアップグレードを要求し同じ接続上でTLSへ切り替える経路なら検証まで通ることを、ユーザーの試作で確認済み。
平文段階では秘密を一切扱わず、TLS化が完了してからペアリング・APIキー認証を行うことを設計の芯とする。

## テーマのコンテキスト

- 前テーマ「CLI HTTPサーバーへのHTTPS対応追加」でコミット済み(`ccbd6fe29`):
  - `src/commands/serve.tls.ts`: 証明書・鍵の解決(`--tls-cert`/`--tls-key`、`CONTINUE_SERVE_TLS_CERT`/`CONTINUE_SERVE_TLS_KEY`)、PEM検証、鍵と証明書のSPKI一致検証、`startCertificateReloadWatcher`(親ディレクトリ監視 + 500msデバウンス + `setSecureContext`)。
  - `src/commands/serve.auth.ts`: Bearer認証(`CONTINUE_SERVE_API_KEY`、SHA-256摘要 + `timingSafeEqual`)、認証失敗レート制限、1MBボディ上限、`resolveServeNetwork`(`--host`/`--port`/`--allow-insecure-http`)、`ServeConfigurationError` によるバインド前 fail-fast。
  - `src/commands/serve.ts`: `https.createServer(tlsMaterial.serverOptions, app)` または `http.createServer(app)` の単一リスナー、起動バナー(スキーム付きURL、`Transport: TLS ...`)。
  - `src/index.ts`: `serve` に `--tls-cert` / `--tls-key` / `--allow-insecure-http`。
  - テストヘルパー `src/test-helpers/tls-fixtures.ts`(Node標準cryptoのみでCA+サーバー証明書を生成)。単体 `serve.tls.test.ts` / `serve.auth.test.ts`、統合 `src/e2e/serve-tls.test.ts` / `serve-auth.test.ts`。
- 既存エンドポイント: `GET /health`(認証不要) / `GET /state` / `POST /message` / `POST /permission` / `POST /pause` / `GET /diff` / `POST /exit`。パス・形式・成功時応答は変更しない。
- 私による実現性 probe(Node v26.15.1、一時CA証明書で実測):
  1. `http.Server` の `upgrade` イベントで `Connection: Upgrade` + `Upgrade: TLS/1.2` を受け取れる(このとき `head` は 0 バイト)。
  2. `101 Switching Protocols` を書き出した後、`new tls.TLSSocket(socket, { isServer: true, ...serverOptions })` でサーバー側ラップが可能。ハンドシェイク成功(TLSv1.3、ALPN `http/1.1` 合意)。
  3. **完成済みの TLSSocket を `https.Server` へ `emit("connection")` してはいけない**。二重ハンドシェイクになり `EPROTO ... wrong version number`。正しくは **`listen` しない専用 `http.Server` へ `emit("connection", tlsSocket)`** し、`tlsSocket.encrypted = true` を設定する。これで既存のExpressアプリ `app` がそのまま動作(`req.socket.encrypted === true`)。
  4. upgraded接続上の keep-alive で複数リクエストが可能(2件確認)。
  5. `upgrade` の `head` は `socket.unshift(head)` でTLS層へ引き継げる(実測: 23バイトを unshift → TLS層が受け取り不正レコードで切断。バイト損失なし)。
  6. クライアント側で `https.Agent({ createConnection: () => tlsSocket })` を使うと二重ハンドシェイクで失敗した。テストは `tlsSocket` へ素のHTTPリクエストバイトを書いて検証する。

## テーマの作業計画

1. `src/commands/serve.starttls.ts`(新規)
   - `Upgrade: TLS/1.2` の検証(その他は拒否)、`101` + `Upgrade: TLS/1.2` + `Connection: Upgrade`。
   - `tls.TLSSocket(socket, { isServer: true, minVersion: "TLSv1.2", ALPNProtocols: ["http/1.1"] })`。
   - ハンドシェイクまでタイムアウト(既定10秒)、平文段階のヘッダーサイズ上限(既定8KB)、アップグレード要求が来るまでの時間上限。超過は切断。
   - `head` が非空なら `socket.unshift(head)` で失わずにTLS層へ渡す。
   - 平文段階のゲート: アップグレード要求以外は `426` + `{"error":"upgrade_required"}`(セッション情報を返さない)。
   - TLS化後は `tlsSocket.encrypted = true` として専用 `http.Server`(never listen)のパーサへ渡す。秘密鍵・認証情報のログ出力なし。
2. `src/commands/serve.pairing.ts`(新規)
   - `PairingRegistry`: 8文字の暗号論的乱数コード(判別しにくい文字を除く英数字)、表示は `XXXX-XXXX`、入力はハイフン無視。
   - 保持は SHA-256 摘要のみ、比較は `crypto.timingSafeEqual`。既定TTL 300秒(上限を設ける)。失敗5回で無効化、成功即無効化。発行は起動時のみ。
   - セッショントークン: `crypto.randomBytes(32)` の base64url、保持はSHA-256摘要のみ、期限は min(サーバー停止, 12時間)、有効セッションは1つのみ(新規成功で旧を無効化)。
3. `src/commands/serve.auth.ts`(変更)
   - 認証を「設定済みAPIキー **または** 有効なセッショントークン」に拡張(摘要比較、既存レート制限は維持)。
   - `POST /pair` / `POST /unpair` はTLS化後の接続のみ受付(`req.socket.encrypted`)。平文段階では受付けない。
   - 設定解決へ `--starttls` / `CONTINUE_SERVE_STARTTLS=1` と `--pairing` / `CONTINUE_SERVE_PAIRING=1` を追加。STARTTLSは証明書・鍵必須。直接HTTPSとの同時指定は起動エラー。
   - ループバック外は (直接HTTPS または STARTTLS) + (APIキー または ペアリング) を必須。平文 + ループバック外は `--allow-insecure-http` のときだけ強い警告付きで許可(その場合ペアリングは不可)。
4. `src/commands/serve.ts`(変更)
   - STARTTLS時は「平文リスナー(ゲート + upgrade処理)」と「TLS側パーサ専用 `http.Server`(`app` をSAMEハンドラーで再利用)」の二本立て。
   - 起動表示: `STARTTLS server listening on http://<host>:<port> (plain HTTP upgrade required)` 等、方式が分かる形。
   - ペアリング有効時はコードを**コンソールにのみ**表示(ログファイルへ残さない)。終了処理でセッションを破棄。
5. `src/index.ts`: `--starttls` / `--pairing` を追加(ヘルプに環境変数を記載)。
6. テスト(一時ディレクトリの証明書を使用、秘密鍵はコミットしない)
   - 単体 `serve.starttls.test.ts`: 101とTLS化、TLS化後の `/health` 200、平文の非アップグレード要求は 426 で処理されない、平文の `POST /message` がキューへ入らない、TLS化後の 401/200。
   - 単体 `serve.pairing.test.ts`: 正しいコード成功→トークンで `/state`、同一コード再利用不可、誤5回で以後失敗、期限切れ失敗、受付中でないときの失敗、`/unpair` 後は 401、ログへコード・トークン・`Authorization` が出ない。
   - 統合 `src/e2e/serve-starttls-pairing.test.ts`: 実プロセスに対する上記 + `--starttls` で証明書/鍵未指定なら起動拒否 + 既存のAPIキー認証と `/health` が不変。
7. ドキュメント: `extensions/cli/README.md` に STARTTLS/ペアリングの使い方、平文段階の制限、**平文のアップグレード要求は中間者により剥奪・偽造されうる(downgrade)** ため秘密はTLS化後にのみ扱う運用上の注意、再発行は再起動時のみ。`extensions/cli/spec/wire-format.md` にSTARTTLSのWire仕様と `POST /pair` / `POST /unpair`、エラー(`426 upgrade_required`、`401 pairing_failed`、受付不可時のコード)を追記。
8. 検証: `npm run typecheck` / `npm run lint` / `npm run format:check` / `npm test` / `npm run build` / 関連e2e。
9. コミットはユーザーの承認後に実施。

## テーマでの問題

1. **アップグレード済み `TLSSocket` を標準HTTPクライアントで再利用できない**: `http.Agent.createConnection` で返すとNode内部のパーサが二重化され `Error: socket hang up` + `TypeError: Cannot read properties of null (reading '_hadError')`。`https.Agent` では再ハンドシェイクで `EPROTO`。
2. **消費済みコードが `410` になっていた**: 消費時に `clearCode()` していたため、同じコードの再利用が誤認証と区別できてしまった(仕様では不可)。
3. **レート制限が発動しない**: 未発行・期限切れの試行が `recordFailure()` を素通りし、全体・送信元別の上限に計上されなかった。
4. **E2Eで `expected 'Upgrade' to be 'upgrade'`**: サーバーは `Connection: Upgrade`(大文字U)を送る。
5. **停止経路の漏れ**: `/exit` 以外(inactivity チェッカー、SIGINT)に STARTTLS ハンドル・セッション・TLS側パーサの片付けが無く、アップグレード済み接続が残る。
6. **バナー誤表示**: APIキーなし・ペアリング有効時に `Authentication: not required` と表示され、実質認証必須である状態と食い違った。
7. **日本語化未適用**: `serve.ts` / `serve.auth.ts` / `serve.tls.ts` / `serve.starttls.ts` のコンソール出力と `ServeConfigurationError` が英語のみ(他モジュールは `t(en, ja)` 規約)。
8. **利用側の混乱(ユーザー報告)**: 平文の `GET /health` が `426` を返すため故障と誤解される。加えて **標準HTTPクライアント(`Invoke-RestMethod`/`curl.exe`)は Upgrade→TLS を持たず、STARTTLSポートへ接続できない**(「直接HTTPSが通らないからSTARTTLS」の前提と衝突)。
9. **テストの不安定(負荷依存)**: フルスイート並列実行で `serve.auth.test.ts`(1MBボディ) と `src/e2e/serve-tls.test.ts` が1件ずつ失敗。単独実行・再実行では全通過 → flaky として扱い、実装起因ではないことを確認。

## 問題に対し試行したこと

- テストクライアントを**素のHTTP/1.1フレーミング自前駆動**(`SocketHttpClient`)へ切替 → `socket hang up` 解消。共通化のため `src/test-helpers/starttls-client.ts` を新設し、単位テスト側の重複実装も統合済み。
- `codeConsumed` を導入し、消費後も摘要を保持したまま**消費済みの再送は通常の誤答と同一の `401 pairing_failed`**。`410 pairing_unavailable` は「受付可能なコードが存在しない」専用に変更。
- 失敗試行(未発行・期限切れ含む)は全て `recordFailure()` へ計上。
- ヘッダー**値**は大小無視で比較、`unknown` の文字列化は `typeof` チェックへ(`no-base-to-string`)。
- 3つの停止経路全てに `startTlsHandle?.close()` / `pairingRegistry?.revokeAll()` / `tlsSideServer?.close()` を追加(`tlsSideServer` は cb なし。単一サーバーの `close` コールバックは1回のみ発行される)。
- バナーへ `Authentication: pairing only` 分岐を追加(APIキー+ペアリング時は併記)。
- **`t(英語, 日本語)` を serve サブシステム一式へ適用**(起動バナー全行、警告、`ServeConfigurationError`)。`logger.*` とワイヤ語彙(`{"error":"upgrade_required"}` 等の error code・ヘッダー)は英語固定の既存規約に従う。テストは `VITEST=true` で英語に固定され、E2Eの子プロセスも `VITEST` を継承するため英語アサーションは不変。

## このテーマで分かった情報

- Node の `http.Server` は `Connection: upgrade` を伴う要求だけを `upgrade` イベントとして発行する。そのため平文ゲート(426)とは別に upgrade を扱う配線が必要
- 101 発行後、完成済み `TLSSocket` は **`listen` しない専用 `http.Server` へ `emit("connection", tlsSocket)`** する(`https.Server` へ渡すと二重ハンドシェイクで `EPROTO`)。`head` の残余バイトは `socket.unshift()` で TLS 層へ引き継げる
- 実測で negotiation 結果は TLSv1.3 / ALPN `http/1.1`。平文段階の上限はヘッダー8KB、アップグレード待ち15秒、ハンドシェイク10秒
- 標準クライアントは Upgrade→TLS を実装していない(`curl.exe` はヘッダー送信のみ可、.NET `HttpClient` は不可)。STARTTLS を使う側はクライアントに約10行の実装が要る
- 多言語化は `src/i18n.ts` の `t(en, ja)`。言語は `CONTINUE_LANG=ja|en` もしくは `Intl` ロケールで決定、テストは英語固定
- 実機スモーク(koboldcpp 証明書、`ローカル証明書ディレクトリ`)で確認: 平文 `/state` → `426 upgrade_required`、アップグレード → `101` → TLS → `/health` 200、`/state` 401 → `/pair` 200 → `/state` 200 → `/unpair` 200 → 401。`~/.continue/logs/cn.log` にコードの出現は 0 件(ログ非汚染を実測)
- 単体 1764 passed / 49 skipped、E2E 18 files / 75 passed。型検査・lint・prettier は緑

## このテーマで新しく決めたこと

- ペアリング失敗の応答は一律 `401 {"error":"pairing_failed"}`。`410 {"error":"pairing_unavailable"}` は受付可能なコードが存在しない場合のみ
- ペアリングコードの再発行はサーバー再起動時のみ(稼働中の変更要求は受け付けない)
- コードとトークンは HMAC-SHA256 摘要のみ保持(HMAC鍵はプロセスごとにランダム、平文はメモリへもディスクへも残さない)
- `POST /pair` / `POST /unpair` は TLS 化後接続のみ(平文は `403 {"error":"tls_required"}`)
- `--starttls` と `--allow-insecure-http` の併用は起動拒否(矛盾した設定)
- 平文段階でアプリのコードは決して呼ばない(`GET /health` ですら `426`)。秘密は TLS 化以後のみ扱う
- コンソール表示は `t()` で二言語化、ログとワイヤ語彙(error code・ヘッダー名)は英語固定
- クライアント側の Upgrade→TLS 実装(リモートモードの `cn` 自身、あるいは運用者向けサンプル)は**本テーマのスコープ外**。次テーマ候補
- LAN実測(LAN 内のアドレス 経由)はスコープ外として保留
