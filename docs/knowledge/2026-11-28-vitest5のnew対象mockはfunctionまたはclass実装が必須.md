# Vitest 5 の new 対象 mock は function または class 実装が必須

2026-11-28 時点、`extensions/cli` の Vitest 5.1.2 + `@modelcontextprotocol/sdk` 1.32 実測（テーマアーカイブ `2026-11-28-extensions-cliテスト修正.md`）。

## 事実

- 実装を持たない `vi.fn()`（および arrow 関数実装の `vi.fn(() => x)`）を `new` すると実行時エラー:
  `[vitest] The vi.fn() mock did not use 'function' or 'class' in its implementation`。
  Vitest 3 以降の仕様で、上流プロジェクトが旧 Vitest で書いていたテストは新版で落ちる。
- エラーは `new` 側ではなく **new した側の try で握りつぶされると姿を消す**。`MCPService.test.ts` では接続失敗が `status: "error"` としてだけ現れ、stderr 警告と一時 `CONTINUE_GLOBAL_DIR` 下の `logs/cn.log`（`Failed to connect to MCP server {"error":"... is not a constructor"}`）で初めて特定できた。

## パターン（適用済み）

- コンストラクタとして使われるモックは function 実装にする:
  `StdioClientTransport: vi.fn(function (this: any) { this.stderr = undefined; })`
- 既存インスタンスを返したい場合は `Client: vi.fn(function (this: any) { return mockClient; })`
  （new を伴う戻り値は arrow 実装では不可）。
- `https` の `Agent` など Node 内蔵クラスのモックも同様。
- async な background 接続を待つテストは `await vi.waitFor(() => expect(...).toBe(...))` でポーリングする（固定 sleep や同期アサーションは並列負荷で不安定）。

## 関連

- ナレッジ `2026-11-27-vitest5ではvi.fnの型注釈を明示する.md`（型側の話。本件は実行時側の話で別問題）。
