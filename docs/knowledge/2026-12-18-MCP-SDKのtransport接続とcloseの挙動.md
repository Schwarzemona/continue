---
name: MCP SDKのtransport接続とcloseの挙動
copyright: © 2026 Schwarzemona All rights reserved.
---

# MCP SDKのtransport接続とcloseの挙動

## 事実(@modelcontextprotocol/sdk 1.32.2)

- `Protocol.connect(transport)` は `this._transport` が設定済みだと `transport.start()` を呼ぶ前に `"Already connected to a transport. Call close() before connecting to a new transport, or use a separate Protocol instance per connection."` を throw する。この失敗では何も閉じられない。
- `Client.connect()` は initialize 失敗時に限り `void this.close()`(未 await)で切断してから throw する。`super.connect()` の "Already connected" では close されない。
- `Protocol.close()` は `await this._transport?.close()`。`_onclose()` が `_transport = undefined` にするので、close 後に同じ Client へ再接続することは可能。
- `StdioClientTransport.start()` は `crossSpawn` を同期的に呼ぶ。つまり spawn は `client.connect()` の内部で起きる。同じ instance で start を二度呼ぶと `"StdioClientTransport already started!"`。
- `StdioClientTransport.close()` は `stdin.end()` → 最大2秒待機 → `SIGTERM` → 最大2秒待機 でプロセスを止める冪等な処理。孤児プロセスを防ぐ要になる。
- `SSEClientTransport` は SDK 側で非推奨扱いで、import 箇所に型の警告が出る(上流由来)。

## 事実(Continue側のMCP接続の形)

- 「再接続」は `gui/src/pages/config/sections/ToolsSection.tsx` の `onRefresh()` → `mcp/reloadServer` → `core/core.ts` → `MCPManagerSingleton.refreshConnection(id)` → `MCPConnection.connectClient(true, managerSignal)`。
- config リロードは `mcpManager.setConnections(mcpOptions, false, { ide })`。full refresh は `forceRefresh: false` なので、接続済みサーバーを勝手に再接続しない。`refreshConnections(true)` はリポジトリ内から呼ばれていない。
- `MCPManagerSingleton.shutdown()` はリポジトリ内のどこからも呼ばれていない(テスト・将来用の API)。
- `connectClient` の `Promise.race` による abort は「待機している側」を解決させるだけで、接続試行本体は中止されない。本体を止めるには試行自身の生存判定が必要。
- `core/tools/callTool.ts` などは `connection.client` を呼び出し時に取得する。接続試行ごとに Client を差し替えても外部の参照は壊れない。
- `MCPContextProvider` 等の status 表示は `MCPManagerSingleton.getStatuses()` 経由で `MCPConnection.getStatus()` を読む。

## 注意点

- transport は `client.connect()` 前(生成直後)に保持しないと、タイムアウトやハンドシェイク失敗で spawn 済みプロセスへの参照を失い孤児になる。
- 前の接続を閉じずに新しい transport で connect すると、失敗しても成功しても古いサーバープロセスが残る。
- Windows で `npx` 等のバッチコマンド経由の MCP サーバーは `cmd.exe` を kill しても孫の `node` が残る余地がある(SDK 側の課題。`stdin.end()` で EOF が届き通常は終了する)。
