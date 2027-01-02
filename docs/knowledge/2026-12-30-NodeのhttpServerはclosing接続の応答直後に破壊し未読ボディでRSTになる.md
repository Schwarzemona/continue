---
name: Nodeのhttp.Serverはclosing接続の応答直後に破壊し未読ボディでRSTになる
copyright: © 2026 Schwarzemona All rights reserved.
---

# Nodeのhttp.Serverはclosing接続の応答直後に破壊し未読ボディでRSTになる

実測で確認した Node(>= 26)の http.Server の挙動。

- `connection: close`(keep-alive 無効)の応答は、フラッシュ完了後にレスポンス本体の送信完了を待たず即 socket が破壊(destroySoon)される。ボディの残りは待たない
- 破壊時点で受信キューに未読のアップロードバイトが残っていると、OS がクローズを RST に翻訳し、クライアントの受信キューにあったはずの応答(401/413 等)まで失われて `read ECONNRESET` になる。タイミングで間欠化する
- keep-alive の接続では、Node はレスポンス送出後に未読ボディを内部の `_dump` で読み捨ててから次に進むため、同じ状況でも応答は届く
- したがって closing 接続で拒否応答を確実に届けるには「残ボディの読み捨て完了後に応答を出す」以外に決定論的な解がない。読み捨てだけ(応答先出し)では改善しないことを対照実験で確認した(ドレインのみ: リセット残存、keep-alive: 全完遂)
- 拒否時に `req.resume()` / `data` ハンドラで読み捨てられる。`raw-body`(body-parser 2.x)は limit 超過時 stream を pause するだけで destroy しないため、エラーハンドラから再開して続きを捨てられる。読み捨ては解析ではないので「認証前に拒否する」順序は保てる
- supertest(superagent)は既定で `connection: close` を送る。supertest 経由の巨大ボディ拒否テストは flaky になりやすい
- テストのクライアントヘルパーは「サーバーの FIN が最後の write コールバックより先に届く」競合を持たせると偽失敗する。バイト引き渡しを同期的に進め、全送信後にクライアント側 FIN を送る形にすると、サーバー FIN は全バイト転送後であることが保証でき競合が消える

適用箇所: `extensions/cli/src/commands/serve.auth.ts` の `respondAfterDrainingBody`、`extensions/cli/spec/wire-format.md` の拒否挙動の明記。
