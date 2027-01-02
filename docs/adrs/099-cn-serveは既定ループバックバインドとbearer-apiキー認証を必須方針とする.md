---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 099: cn serve は既定ループバックバインドと Bearer APIキー認証を必須方針とする

## 状態

受理済み（2026-12-29）。

## 背景

フォーク元の `cn serve`（`extensions/cli/src/commands/serve.ts`）は認証が無く、`app.listen(port, cb)` で全インターフェース（`0.0.0.0` 相当）へバインドしていた。外部公開時に第三者が `POST /message`（メッセージ送信）や `POST /permission`（ツール承認）を行える状態は許容できない。一方で既存エンドポイントのパス・形式・成功時応答は互換性として維持しなければならない。

## 決定

1. **認証・待ち受け制御は `extensions/cli/src/commands/serve.auth.ts` に集約する**。core・サービスコンテナを import しない独立モジュールとし、テスト高速化（core 依存ツリーを読み込まない）と責任範囲の明確化を図る。
2. **既定バインドは `127.0.0.1:8000`**。`--host` / `--port` で変更可。ループバック外へバインドするには APIキーが必須（未設定なら `ServeConfigurationError` でバインド前に起動拒否）。
3. **APIキーは環境変数 `CONTINUE_SERVE_API_KEY` のみ**。引数・設定ファイル・リポジトリへ書かない。比較は SHA-256 摘要化後に `crypto.timingSafeEqual`。
4. **`GET /health` は認証不要の唯一エンドポイント**とし、`{"ok":true}` のみを返す。
5. **ミドルウェア順序は「health → ベアラ認証 → JSONボディ解析（1MB上限）」**。認証失敗時にボディを解析させず、401 を優先する。失敗時は `401` + `WWW-Authenticate: Bearer` + `{"error":"unauthorized"}`。
6. **認証失敗のレート制限は外部依存を持たず、プロセス内スライディングウィンドウ**（既定 60秒/10回、送信元IP基準）で実装する。
7. **クライアント側も同じ環境変数を読む**。リモートモードの fetch 全箇所へ `bearerAuthHeaders()`（`serve.auth.ts`）で `Authorization` を付与し、トークンをコマンドライン引数にしない方針を統一する。
8. 認証キーの診断は method・path・失敗回数だけを渡す `onAuthFailure` レポータ経由とし、キーやヘッダー値を渡さない。

## 影響

- プラス: 外部公開時の無認証アクセスが塞がれる。認証ロジックが core 非依存で単体テストが高速（27テスト 0.4秒）。
- プラス: 既定バインド変更は既存外部公開運用（devbox control plane はアウトバウンドのストレージ同期のみで serve へ HTTP 接続しない）へ影響しないことを `docs/storage-sync.md` 等で確認済み。
- マイナス: `.env` に `CONTINUE_SERVE_API_KEY` を置くと認証が有効になる（`env.ts` が dotenv で読む）。運用上の注意として README に記載。
- マイナス: APIキー設定済みでクライアントに同環境変数がないと 401 になる。サーバー・クライアントの両方に設定が必要。
