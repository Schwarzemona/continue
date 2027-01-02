---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 111: STARTTLS の TLS 側タイムアウトを明示し、接続の解放は STARTTLS stage が行う

## 状態

受理済み（2026-12-30）。

## 背景

`cn serve --starttls` で、ペアリング後1〜2ターンは `GET /state` が正常なのに3ターン目以降は空応答（接続後何も返らず切れる）が繰り返された。実測により、`listen()` しない parser側 `http.Server` が Node 既定の keep-alive（5秒 + 1秒 grace）をアップグレード済み接続へ適用し、ターン間のアイドルで切断していることが直接原因だと確定した（ナレッジ「Nodeのhttp.Serverは注入ソケットでもkeep-aliveを武装しcloseIdleConnectionsでは解放できない」）。

同時に、アイドル窓を延ばすと既存の終了処理が止まった。平文リスナーはアップグレード済み接続の base socket を追跡し続けるため `close()` が TLS のアイドル窓ぶん待ち、`closeIdleConnections()` / `closeAllConnections()` は注入したソケットに届かない。加えて、平文段の `timeout` リスナーは `setTimeout(0)` でも残る（潜在欠陥。本番構成では発火しないことを確認済み）。確立済み接続の error にもハンドラが無く、サイレントに消える。

## 決定

1. **TLS 側のタイムアウトは構築時に明示する**: `createTlsSideServerOptions()` が `{ keepAliveTimeout: 65_000, headersTimeout: 70_000, requestTimeout: 300_000 }` を返し（下限1秒、headers ≥ keepAlive）、parser側サーバーは必ずこのオプション付きで生成する。平文段のアップグレード前 budgets（15秒 / 8KB）は TLS 側へ持ち込まない。
2. **アップグレード前アイドルのハンドラは名前付きで保持し、アップグレード時に `removeListener` + `setTimeout(0)` で解除する**（`WeakMap<net.Socket, handler>`）。
3. **ハンドシェイク用 error ハンドラは `secure` 発火時に解除**し、以降の socket error は `onEstablishedError` で code のみ報告する（ハンドシェイク失敗として誤計上しない）。
4. **両 stage に `clientError` ハンドラを登録**する（`serve.httpErrors.ts` の `createClientErrorHandler`。parse error は `400 {"error":"bad_request"}` + destroy、それ以外は destroy のみ、診断は stage 名と code のみをログへ）。
5. **接続の解放は接続を作った側が行う**: `StartTlsHandle.releaseConnections()` が stage 追跡中の TLSSocket を `destroy()` する。終了経路3箇所（`POST /exit` / inactivity / SIGINT）で `close()` に続けて呼ぶ。`POST /exit` は応答を返す接続を切らないよう、遅延実行側（grace後）で解放する。plain 側サーバーの idle release は行わない（実行中リクエストを断つため）。

## 影響

- プラス: ターン間にアイドルが入っても接続が生き、空応答が解消した（6秒アイドル後の再リクエストが 200、回帰テストで固定）。
- プラス: 終了処理はアイドル窓を待たず即完了する（e2e の `serve did not exit in time` が解消）。
- プラス: 解析不能要求・確立後切断が code 付きでログに残り、秘密は含まない。
- マイナス: 65秒の keep-alive はそれだけの間 fd と接続を保持する。クライアント側は依然として切断に備え空応答時の再接続リトライを持つべきで、サーバー側の窓延長は根本解決ではない。
- マイナス: `releaseConnections()` は `destroy()` であるため、終了時点で実行中のリクエストは途中断ちとなる（いずれの終了経路も処理を中断する意味づけのため許容）。
