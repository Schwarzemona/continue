---
name: MCPサーバーのenable-disableとGUIへのステータス通知の非対称
copyright: © 2026 Schwarzemona All rights reserved.
---

# MCPサーバーのenable-disableとGUIへのステータス通知の非対称

## 事実(core/context/mcp)

- `mcp/setServerEnabled(false)` → `MCPManagerSingleton.setEnabled(id, false)` → `MCPConnection.disconnect(true)` → status "disabled"。この経路は `onConnectionsRefreshed`(=reloadConfig)を呼ばないため、GUI へステータス再通知が発生しない。切断後の GUI 表示は optimistic 更新のみに依存する。
- `mcp/setServerEnabled(true)` → `setEnabled(id, true)` は `conn.status = "not-connected"` を先に設定し、`refreshConnection(id)` を呼ぶ(`connectClient` の "disabled" ガードを通すため)。
- `connectClient` の `if (this.status === "disabled") return;` ガードは、config リロード(`refreshConnections`)で無効サーバーが接続されるのを防ぐために必要で、削除できない。意図的な再接続の振り向けは manager 層(`refreshConnection`)が担う。
- `refreshConnection` は `mcp/reloadServer`、OAuth 完了(`AUTHORIZED`)、`mcp/removeAuthentication` の共通経路。OAuth 系は "error"/"authenticating"/"connected" 状態でのみ GUI から発火するため、disabled 振り向け(ADR 069)の影響は `mcp/reloadServer` 経路のみ。
- GUI の `onRefresh` は status で経路を分ける: "disabled" → `mcp/setServerEnabled(true)`、それ以外 → `mcp/reloadServer`。GUI の status が core とずれると送られるメッセージ自体が誤る。

## 注意点

- core の status を GUI が誤って表示している状態(optimistic 更新の破綻など)では、「再接続」が `mcp/reloadServer` 経路に流れ、core 側では disabled ガードで無音の no-op になりうる(ADR 069 以降は disabled 検知で有効化へ振り向けられる)。
- `mcp/setServerEnabled(false)` 後も core 側の loaded config にはそのサーバーのツールが残る(次の reloadConfig まで)。ツール呼び出しは `getConnection` 経由で実接続を見るため、切断済みサーバーのツール実行は失敗する。
