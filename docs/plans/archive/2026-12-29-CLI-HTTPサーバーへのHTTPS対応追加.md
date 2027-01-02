---
name: CLI HTTPサーバーへのHTTPS対応追加
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLI HTTPサーバーへのHTTPS対応追加

## テーマの目的

`cn serve` のHTTPサーバーに、Node.js標準機能だけを用いたTLS終端(HTTPS)を追加する。
既存のAPIキー認証・`GET /health`・待ち受けホスト指定の挙動は維持したまま、外部接続時にAPIキーと会話内容を通信経路上で保護できるようにすることが目的。

## テーマのコンテキスト

- 対象は `extensions/cli/src/commands/serve.ts` が起動するExpressサーバーと、その起動制御を持つ `extensions/cli/src/commands/serve.auth.ts`。
- 既存のエンドポイント: `GET /health` / `GET /state` / `POST /message` / `POST /permission` / `POST /pause` / `GET /diff` / `POST /exit`。
- 前テーマ「CLI HTTPサーバーのAPIキー認証」で、既定バインド `127.0.0.1:8000`、`CONTINUE_SERVE_API_KEY` によるBearer認証、`/health` の認証不要化、レート制限、CORS無効が実装済み。
- 追加要件:
  - `--tls-cert <path>` / `--tls-key <path>` と環境変数 `CONTINUE_SERVE_TLS_CERT` / `CONTINUE_SERVE_TLS_KEY`(引数優先)。
  - 片方だけの指定、ファイル不正、鍵と証明書の非対応では起動拒否(平文HTTPへフォールバックしない)。
  - ループバック外は原則「APIキー + HTTPS」の両方を必須。平文HTTPの外部待ち受けは `--allow-insecure-http` のオプトイン時のみ、強い警告付きで許可。
  - TLS最低バージョンはTLS 1.2。起動時のURL表示は実際のスキームで出す。
  - 証明書ファイル更新時の.hot reload(`server.setSecureContext` + ファイル監視 + デバウンス)は検討のうえ、無理がなければ導入。
  - 追加のHTTPリダイレクト用リスナーは立てない。CORS無効維持。新しい外部依存は追加しない。
- 検証時に使う証明書は `ローカル証明書ディレクトリ`(自前CA: `ca.crt`/`ca.key` と `server.crt`/`server.key`)。テスト用証明書は一時ディレクトリで生成し、秘密鍵はコミットしない。

## テーマの作業計画

1. 既存実装・テスト構成の調査(完了: `serve.ts`、`serve.auth.ts`、単体/e2eテスト、spec/wire-format.md、README)。
2. 証明書生成手段の確定(テスト用)。opensslはPATH上に無くGit同梱。Node標準のcryptoだけで自己署名証明書をDER生成するテストヘルパーを実装し、 openssl と実TLSハンドシェイクで正しさを確認する。
3. `src/commands/serve.tls.ts`(新規)を追加:
   - 証明書/秘密鍵パスの解決(引数優先、環境変数フォールバック、片方指定は拒否)
   - PEM読み取り検証(X.509チェーン、秘密鍵の復号、証明書と鍵の公開鍵一致検証)
   - `https.ServerOptions` 構築(minVersion TLSv1.2)、`crypto.createSecureContext` による再読み込み
   - ディレクトリ監視 + デバウンス + `setSecureContext` によるhot reload(失敗時は警告のみで既存証明書で継続)
4. `src/commands/serve.auth.ts` へトランスポート方針を追加: ループバック外はAPIキー必須(従来)に加え、HTTPS未設定なら `--allow-insecure-http` が無ければ起動拒否。
5. `src/commands/serve.ts` へ `https.createServer` を組み込み、起動前検証、スキーム付きURL表示、hot reload開始を組み込む。
6. `src/index.ts` の `serve` サブコマンドへ `--tls-cert` / `--tls-key` / `--allow-insecure-http` を追加。
7. テスト追加・更新:
   - 単体 `src/commands/serve.tls.test.ts`(解決・検証・hot reload・実HTTPS往復)
   - 単体 `src/commands/serve.auth.test.ts`(新しいトランスポート方針)
   - 統合 `src/e2e/serve-tls.test.ts`(実プロセス + 実HTTPS)
8. ドキュメント更新(README の `cn serve`、`spec/wire-format.md`)。
9. 検証: `npm run typecheck`、`npm run lint`、`npm run format:check`、`npm test`、`npm run build` 後に関連e2e。
10. コミットせず差分確認状態で停止し、報告する。

## テーマでの問題

1. **型定義**: `SecureContext` / `SecureVersion` を `crypto` 名前空間から取れず型エラー。さらに `crypto.createSecureContext` は `crypto` には存在しない(`tls` のAPI)ため、実行時 TypeError となり `reloadNow()` が false を返していた。
2. **テスト用証明書の不正 (`INVALID_PURPOSE`)**: 純Node生成の証明書でTLSハンドシェイクが `INVALID_PURPOSE` で拒否された。KeyUsage と ExtendedKeyUsage の欠落が原因。
3. **SAN のエンコードミス**: IPv4アドレスを dNSName(0x82) で入れてしまいクライアント側のホスト名検証で失敗。
4. **ホットリロードのテストが通らない**:
   - 証明書だけを書き換え秘密鍵を書き換えていなかった。新しい証明書は新しい鍵の組なので、`loadServeTlsMaterial` の鍵一致検証が正しく弾いていた(実装ではなくテスト設計の落ち度)。
   - 対で書き換えても指紋が変わって見えない。Node v19+ で `https.globalAgent` の keep-alive が既定 true し、同じTLSセッションが再利用されハンドシェイクが再実行されていなかった。
5. **`npm run typecheck` で `../../core/**.ts` の大量エラー**: `core/dist` が存在せず、core のソースがCLIの `moduleResolution: nodenext` で直接型検査されていた(環境要因。私の変更とは無関係)。

## 問題に対し試行したこと

- `SecureContext` / `SecureVersion` / `createSecureContext` は `tls` モジュールから import する(`crypto` ではない)。
- 証明書生成は DER レベルで実装し、KeyUsage(`digitalSignature` / `keyCertSign` / `cRLSign`)、EKU(`serverAuth` = 1.3.6.1.5.5.7.3.1)、SAN を付与。Git同梱の `openssl x509 -text` で解析して属性を確認し、実 `tls` ハンドシェイクで妥当性を確認した。
- SAN の IPv4 は iPAddress(0x87) でエンコード。
- ホットリロードの検証は `agent: false` で毎回新しい接続を使い、`getPeerCertificate(true).fingerprint256` の变化で判定した。更新は cert/key を必ず対で書き込む。
- watcher は「親ディレクトリ監視 + ファイル名フィルタ + デバウンス」。再読込失敗時は警告のみで既存コンテキストで継続する設計を確認した。
- CLI の型検査の前に core をビルドした(`cd core; npm run build` = `tsc -p ./tsconfig.npm.json`)。

## このテーマで分かった情報

- Node 26 でも `crypto.createSecureContext` は存在せず、正しくは `tls.createSecureContext`。`crypto.SecureContext` という型も存在しない。
- Node 19+ の `https.globalAgent` は keep-alive 既定 true。証明書ローテーションを検証するには `agent: false` が必須。確立済み接続は古い証明書のまま(新しいハンドシェイクから新しい証明書)で、これはTLSとして正常な挙動。
- 証明書と鍵の対応は、両方の SubjectPublicKeyInfo(SPKI) DER を比較して判定できる。
- 更新ツール(certbot等)は cert と key を対で差し替える。cert だけ差し替えると鍵不一致になる。
- 自己署名証明書でもサーバー側は起動する(問題はクライアントの信頼設定のみ)。
- `fs.watch` は Windows の一時ディレクトリでも動作し、連続書き込みはデバウンスで1回にまとめられる。
- `extensions/cli` の `npm run typecheck` は `core/dist` のビルドが前提。無いと core ソースを直接検査して大量の TS2835 が出る。
- e2e テストは `dist/cn.js` が必要なので、実行前に `npm run build`(extensions/cli)が必要。
- 検証結果: 単体 `npm test` 1720件成功、`src/e2e/serve-auth.test.ts` + `src/e2e/serve-tls.test.ts` 9件成功、typecheck / lint / format:check クリーン。
- Windows のクライアントによって検証の厳格さが違う。koboldcpp の CA(信頼ストア導入済み)で実測した結果:
  - PowerShell 7 の `Invoke-RestMethod` は既定の検証で 200(Windows の信頼ストアを参照)。
  - 既定の `curl.exe`(Schannelビルド)は exit 35。`-v` の詳細で `CRYPT_E_NO_REVOCATION_CHECK (0x80092012)` と判明。**信頼ではなく失効確認**で弾かれる(証明書に CRL の CDP / OCSP の AIA が入っていないため)。`--cacert` は Schannel ではほぼ効かず、`-k` は検証自体を跳过する。
  - Node は OS の信頼ストアを読まない。素の状態では `UNABLE_TO_VERIFY_LEAF_SIGNATURE`、`NODE_EXTRA_CA_CERTS=<ca.crt>` で 200。

## このテーマで新しく決めたこと

- TLS関連の論理は `src/commands/serve.tls.ts` に分離し、依存方向は `serve.auth.ts` → `serve.tls.ts` の一方向(core・サービスコンテナへの依存は持たせない)。
- **平文HTTPへのフォールバック禁止**: 証明書/鍵のペアが不完全・不正なら、ポートをバインドする前に起動を拒否する。
- **ループバック外は APIキー + HTTPS の両方を必須**。平文HTTPでの外部待ち受けは `--allow-insecure-http` の明示的オプトイン時だけ、強い警告付きで許可する。
- ネゴシエート下限は TLS 1.2。リダイレクト用の追加リスナーは立てない。外部依存(ACMEクライアント等)は追加しない。
- 秘密鍵のPEM本文・鍵の内容・`Authorization` ヘッダーの値は端末にもログにも出さない。エラーメッセージには Node/OpenSSL のエラーコードのみを含める。
- 証明書のホットリロードは親ディレクトリ監視 + 既定500msデバウンス + `setSecureContext`。失敗時は既存の証明書で継続し、成功時は端末とログの両方へ通知する。
- テスト用証明書は `src/test-helpers/tls-fixtures.ts`(Node標準cryptoのみ)で生成し、一時ディレクトリにだけ置く。リポジトリに秘密鍵を置かない。
- セットアップスクリプト(`scripts/install-dependencies.ps1` / `install-dependencies.sh`)のCoreセクションで `npm run build` を実行し、`core/dist` を必ず用意する。下流の `tsc` 型検査(gui/cli)と CLI の build・e2e は `@continuedev/core` を `core/dist` 経由で解決するため、無い場合は core ソースへフォールバックして大量の TS2835 が出る。
