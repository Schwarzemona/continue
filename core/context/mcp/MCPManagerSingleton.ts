// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";

import type { InternalMcpOptions, MCPServerStatus } from "../..";
import type { MCPExtras } from "./MCPConnection";
import MCPConnection from "./MCPConnection";

export class MCPManagerSingleton {
  private static instance: MCPManagerSingleton | undefined;

  public onConnectionsRefreshed?: () => void;
  public connections = new Map<string, MCPConnection>();

  private abortController: AbortController = new AbortController();

  private constructor() {
    // シングルトン: getInstance 経由でのみ構築するため、構築時の処理は持たない
  }

  public static getInstance(): MCPManagerSingleton {
    MCPManagerSingleton.instance ??= new MCPManagerSingleton();
    return MCPManagerSingleton.instance;
  }

  async setEnabled(serverId: string, enabled: boolean) {
    const conn = this.connections.get(serverId);
    if (conn) {
      if (enabled) {
        conn.status = "not-connected";
        await this.refreshConnection(serverId);
      } else {
        try {
          await conn.disconnect(true);
        } catch (e) {
          console.error(`Error disconnecting from MCP server ${serverId}`, e);
        }
      }
    }
  }

  createConnection(id: string, options: InternalMcpOptions): MCPConnection {
    const existing = this.connections.get(id);
    if (existing) {
      return existing;
    }
    const connection = new MCPConnection(options);
    this.connections.set(id, connection);
    return connection;
  }

  getConnection(id: string) {
    return this.connections.get(id);
  }

  async shutdown() {
    const entries = Array.from(this.connections.entries());
    this.connections.clear();
    if (entries.length > 0) {
      await Promise.allSettled(
        entries.map(async ([, connection]) => {
          connection.abortController.abort();
          // disconnect() closes the transport as well, which is what actually
          // stops a spawned stdio MCP server.
          await connection.disconnect();
        }),
      );
    }
  }

  setConnections(
    servers: InternalMcpOptions[],
    forceRefresh: boolean,
    extras?: MCPExtras,
  ) {
    // Remove any connections that are no longer in config
    const removedEntries = Array.from(this.connections.entries()).filter(
      ([id, connection]) =>
        !servers.find(
          // Refresh the connection if TransportOptions changed
          (s) =>
            s.id === id && this.compareTransportOptions(connection.options, s),
        ),
    );
    removedEntries.forEach(([id, connection]) => {
      // disconnect() also closes the transport, so the server process started
      // for a removed/changed entry does not keep running.
      void connection.disconnect();
      this.connections.delete(id);
    });

    // Add any connections that are not yet in manager
    const hasNewServer = servers.some(
      (server) => !this.connections.has(server.id),
    );
    servers.forEach((server) => {
      if (this.connections.has(server.id)) {
        const conn = this.connections.get(server.id);
        if (conn) {
          // We need to update it. Some attributes may have changed, such as name, faviconUrl, etc.
          conn.options = server;
        }
      } else {
        this.connections.set(server.id, new MCPConnection(server, extras));
      }
    });

    // NOTE the id is made by stringifying the options
    if (removedEntries.length > 0 || hasNewServer) {
      void this.refreshConnections(forceRefresh);
    }
  }

  private compareTransportOptions(
    a: InternalMcpOptions,
    b: InternalMcpOptions,
  ): boolean {
    if (a.type !== b.type) {
      return false;
    }
    if ("command" in a && "command" in b) {
      return (
        a.command === b.command &&
        JSON.stringify(a.args) === JSON.stringify(b.args) &&
        this.compareEnv(a.env, b.env)
      );
    } else if ("url" in a && "url" in b) {
      return a.url === b.url;
    }
    return false;
  }

  private compareEnv(
    aEnv: Record<string, string> | undefined,
    bEnv: Record<string, string> | undefined,
  ): boolean {
    const a = aEnv ?? {};
    const b = bEnv ?? {};
    const aKeys = Object.keys(a);
    const bKeys = Object.keys(b);

    return (
      aKeys.length === bKeys.length && aKeys.every((key) => a[key] === b[key])
    );
  }

  async refreshConnection(serverId: string) {
    const connection = this.connections.get(serverId);
    if (!connection) {
      throw new Error(`MCP 接続 ${serverId} が見つかりませんでした`);
    }
    if (connection.status === "disabled") {
      // 再接続要求は「接続したい」という意図の要求である。disabled のまま
      // connectClient(true) を呼ぶと "disabled" ガードで無音の no-op になり、
      // ユーザーは再接続を2回押すまで繋がらなかった。有効化へ振り向ける。
      await this.setEnabled(serverId, true);
      return;
    }
    await connection.connectClient(true, this.abortController.signal);
    if (this.onConnectionsRefreshed) {
      this.onConnectionsRefreshed();
    }
  }

  async refreshConnections(force: boolean) {
    this.abortController.abort();
    this.abortController = new AbortController();
    await Promise.race([
      new Promise((resolve) => {
        this.abortController.signal.addEventListener("abort", () => {
          resolve(undefined);
        });
      }),
      (async () => {
        await Promise.all(
          Array.from(this.connections.values()).map(async (connection) => {
            await connection.connectClient(force, this.abortController.signal);
          }),
        );
        if (this.onConnectionsRefreshed) {
          this.onConnectionsRefreshed();
        }
      })(),
    ]);
  }

  getStatuses(): (MCPServerStatus & { client: Client })[] {
    return Array.from(this.connections.values()).map((connection) => ({
      ...connection.getStatus(),
      client: connection.client,
    }));
  }

  setStatus(serverId: string, status: MCPServerStatus["status"]) {
    // 存在しない serverId への状態更新は実行時 TypeError ではなく無視として扱う。
    const connection = this.connections.get(serverId);
    if (!connection) {
      console.error(`Cannot set MCP status: connection ${serverId} not found`);
      return;
    }
    connection.status = status;
  }

  async getPrompt(
    serverName: string,
    promptName: string,
    args: Record<string, string> = {},
  ) {
    const connection = this.connections.get(serverName);
    if (!connection) {
      throw new Error(
        `プロンプトの取得中にエラーが発生しました: MCP 接続 ${serverName} が見つかりませんでした`,
      );
    }
    return connection.client.getPrompt({
      name: promptName,
      arguments: args,
    });
  }
}
