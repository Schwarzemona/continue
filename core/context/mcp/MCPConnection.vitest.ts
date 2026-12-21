// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import path from "path";
import { pathToFileURL } from "url";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  InternalSseMcpOptions,
  InternalStdioMcpOptions,
  InternalWebsocketMcpOptions,
} from "../..";
import * as ideUtils from "../../util/ideUtils";
import MCPConnection from "./MCPConnection";

// Mock the shell path utility
vi.mock("../../util/shellPath", () => ({
  getEnvPathFromUserShell: vi
    .fn()
    .mockResolvedValue("/usr/local/bin:/usr/bin:/bin"),
}));

describe("MCPConnection", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("constructor", () => {
    it("should create instance with stdio transport", () => {
      const options: InternalStdioMcpOptions = {
        name: "test-mcp",
        id: "test-id",
        type: "stdio",
        command: "test-cmd",
        args: ["--test"],
        env: { TEST: "true" },
      };

      const conn = new MCPConnection(options);
      expect(conn).toBeInstanceOf(MCPConnection);
      expect(conn.status).toBe("not-connected");
    });

    it("should create instance with stdio transport including cwd", () => {
      const options: InternalStdioMcpOptions = {
        name: "test-mcp",
        id: "test-id",
        type: "stdio",
        command: "test-cmd",
        args: ["--test"],
        env: { TEST: "true" },
        cwd: "/path/to/working/directory",
      };

      const conn = new MCPConnection(options);
      expect(conn).toBeInstanceOf(MCPConnection);
      expect(conn.status).toBe("not-connected");
      if (conn.options.type === "stdio") {
        expect(conn.options.cwd).toBe("/path/to/working/directory");
      }
    });

    it("should create instance with websocket transport", () => {
      const options: InternalWebsocketMcpOptions = {
        name: "test-mcp",
        id: "test-id",
        type: "websocket",
        url: "ws://test.com",
      };

      const conn = new MCPConnection(options);
      expect(conn).toBeInstanceOf(MCPConnection);
      expect(conn.status).toBe("not-connected");
    });

    it("should create instance with SSE transport", () => {
      const options: InternalSseMcpOptions = {
        name: "test-mcp",
        id: "test-id",
        type: "sse",
        url: "http://test.com/events",
      };

      const conn = new MCPConnection(options);
      expect(conn).toBeInstanceOf(MCPConnection);
      expect(conn.status).toBe("not-connected");
    });

    it("should create instance with SSE transport and custom headers", () => {
      const options: InternalSseMcpOptions = {
        name: "test-mcp",
        id: "test-id",
        type: "sse",
        url: "http://test.com/events",
        requestOptions: {
          headers: {
            Authorization: "Bearer token123",
            "X-Custom-Header": "custom-value",
          },
        },
      };

      const conn = new MCPConnection(options);
      expect(conn).toBeInstanceOf(MCPConnection);
      expect(conn.status).toBe("not-connected");
    });

    it("should throw on invalid transport type", async () => {
      const options = {
        name: "test-mcp",
        id: "test-id",
        type: "invalid" as any,
        url: "",
      };

      const conn = new MCPConnection(options);
      const abortController = new AbortController();

      // The validation now happens during connectClient, not constructor
      await conn.connectClient(false, abortController.signal);

      expect(conn.status).toBe("error");
      expect(conn.errors[0]).toContain(
        "サポートされていないトランスポートタイプです: invalid",
      );
    });
  });

  describe("getStatus", () => {
    it("should return current status", () => {
      const options: InternalStdioMcpOptions = {
        name: "test-mcp",
        id: "test-id",
        type: "stdio",
        command: "test",
        args: [],
      };

      const conn = new MCPConnection(options);
      const status = conn.getStatus();

      expect(status).toEqual({
        ...options,
        errors: [],
        infos: [],
        isProtectedResource: false,
        prompts: [],
        resources: [],
        resourceTemplates: [],
        tools: [],
        status: "not-connected",
      });
    });
  });

  describe("resolveCwd", () => {
    const baseOptions = {
      name: "test-mcp",
      id: "test-id",
      type: "stdio" as const,
      command: "test-cmd",
      args: [],
    };

    it("should return absolute cwd unchanged", async () => {
      const conn = new MCPConnection(baseOptions);

      await expect((conn as any).resolveCwd("/tmp/project")).resolves.toBe(
        "/tmp/project",
      );
    });

    it("should resolve relative cwd using IDE workspace", async () => {
      const ide = {} as any;
      const mockPath = path.resolve("/workspace/src");
      const mockUri = pathToFileURL(mockPath).href;
      const mockResolve = vi
        .spyOn(ideUtils, "resolveRelativePathInDir")
        .mockResolvedValue(mockUri);
      const conn = new MCPConnection(baseOptions, { ide });

      await expect((conn as any).resolveCwd("src")).resolves.toBe(mockPath);
      expect(mockResolve).toHaveBeenCalledWith("src", ide);
    });

    it("should fall back to homedir for remote URIs that cannot be used as local cwd", async () => {
      const ide = {} as any;
      vi.spyOn(ideUtils, "resolveRelativePathInDir").mockResolvedValue(
        "vscode-remote://ssh-remote+192.168.137.2/home/user/project",
      );
      const conn = new MCPConnection(baseOptions, { ide });

      const { homedir } = require("os");
      await expect((conn as any).resolveCwd("src")).resolves.toBe(homedir());
    });
  });

  describe("connectClient", () => {
    const options: InternalStdioMcpOptions = {
      name: "test-mcp",
      id: "test-id",
      type: "stdio",
      command: "test-cmd",
      args: [],
    };

    it("should connect successfully", async () => {
      const conn = new MCPConnection(options);
      const mockConnect = vi
        .spyOn(Client.prototype, "connect")
        .mockResolvedValue(undefined);
      vi.spyOn(Client.prototype, "getServerCapabilities").mockReturnValue({
        resources: {},
        tools: {},
        prompts: {},
      });

      vi.spyOn(Client.prototype, "listResources").mockResolvedValue({
        resources: [{ name: "test-resource", uri: "test-uri" }],
      });
      vi.spyOn(Client.prototype, "listTools").mockResolvedValue({
        tools: [
          {
            name: "test-tool",
            inputSchema: {
              type: "object",
            },
          },
        ],
      });
      vi.spyOn(Client.prototype, "listPrompts").mockResolvedValue({
        prompts: [{ name: "test-prompt" }],
      });

      const abortController = new AbortController();
      await conn.connectClient(false, abortController.signal);

      expect(conn.status).toBe("connected");
      expect(conn.resources).toHaveLength(1);
      expect(conn.tools).toHaveLength(1);
      expect(conn.prompts).toHaveLength(1);
      expect(mockConnect).toHaveBeenCalled();
    });

    it("should handle custom connection timeout", async () => {
      const conn = new MCPConnection({ ...options, timeout: 1500 });
      const mockConnect = vi
        .spyOn(Client.prototype, "connect")
        .mockImplementation(
          () => new Promise((resolve) => setTimeout(resolve, 1000)),
        );

      // Mock the required methods for successful connection
      vi.spyOn(Client.prototype, "getServerCapabilities").mockReturnValue({
        resources: {},
        tools: {},
        prompts: {},
      });

      const abortController = new AbortController();
      await conn.connectClient(false, abortController.signal);

      expect(conn.status).toBe("connected");
      expect(mockConnect).toHaveBeenCalled();
    });

    it("should handle connection timeout", async () => {
      const conn = new MCPConnection({ ...options, timeout: 50 });
      vi.spyOn(Client.prototype, "connect").mockImplementation(
        () => new Promise((resolve) => setTimeout(resolve, 100)),
      );

      const abortController = new AbortController();
      await conn.connectClient(false, abortController.signal);

      expect(conn.status).toBe("error");
      expect(conn.errors[0]).toContain('"test-mcp" への接続に失敗しました');
      // The connection should timeout before connect is called due to transport construction
      // Since transport construction happens first, and we're not mocking that,
      // the timeout will happen during transport construction or connect attempt
    });

    it("should handle already connected state", async () => {
      const conn = new MCPConnection(options);
      conn.status = "connected";

      const mockConnect = vi.spyOn(Client.prototype, "connect");
      const abortController = new AbortController();

      await conn.connectClient(false, abortController.signal);

      expect(mockConnect).not.toHaveBeenCalled();
      expect(conn.status).toBe("connected");
    });

    it("should handle transport errors", async () => {
      const conn = new MCPConnection(options);
      const mockConnect = vi
        .spyOn(Client.prototype, "connect")
        .mockRejectedValue(new Error("spawn test-cmd ENOENT"));

      const abortController = new AbortController();
      await conn.connectClient(false, abortController.signal);

      expect(conn.status).toBe("error");
      expect(conn.errors[0]).toContain('コマンド "test-cmd" が見つかりません');
      expect(mockConnect).toHaveBeenCalled();
    });

    it("connectClient reconnect: closes the previous connection before reconnecting", async () => {
      const conn = new MCPConnection(options);
      const events: string[] = [];

      vi.spyOn(Client.prototype, "connect").mockImplementation(async () => {
        events.push("connect");
      });
      vi.spyOn(Client.prototype, "close").mockImplementation(async () => {
        events.push("close");
      });
      vi.spyOn(Client.prototype, "getServerCapabilities").mockReturnValue({});

      const abortController = new AbortController();
      await conn.connectClient(false, abortController.signal);
      const firstClient = conn.client;

      await conn.connectClient(true, abortController.signal);

      // 再接続は新しい接続を重ねず、前の接続を閉じてから接続し直す
      expect(events).toEqual(["close", "connect", "close", "connect"]);
      // 接続試行ごとに別の Client を使う(SDKは Client 1つにつき1 transport)
      expect(conn.client).not.toBe(firstClient);
      expect(conn.status).toBe("connected");
    });

    it("connectClient reconnect: does not launch a second server while connecting", async () => {
      const conn = new MCPConnection(options);
      const mockConnect = vi
        .spyOn(Client.prototype, "connect")
        .mockImplementation(async () => {
          await new Promise((resolve) => setTimeout(resolve, 20));
        });
      vi.spyOn(Client.prototype, "getServerCapabilities").mockReturnValue({});

      const abortController = new AbortController();
      const first = conn.connectClient(false, abortController.signal);
      const reconnect = conn.connectClient(true, abortController.signal);
      await Promise.all([first, reconnect]);

      // 進行中の試行は新しい再接続に取って代わられ、サーバーの起動は1回だけ
      expect(mockConnect).toHaveBeenCalledTimes(1);
      expect(conn.status).toBe("connected");
    });

    it("connectClient reconnect: closes the transport when the attempt times out", async () => {
      const conn = new MCPConnection({ ...options, timeout: 50 });
      vi.spyOn(Client.prototype, "connect").mockImplementation(
        () => new Promise((resolve) => setTimeout(resolve, 100)),
      );
      // close() こそが spawn された stdio サーバーを止める処理
      const mockTransportClose = vi
        .spyOn(StdioClientTransport.prototype, "close")
        .mockResolvedValue(undefined);

      const abortController = new AbortController();
      await conn.connectClient(false, abortController.signal);

      expect(conn.status).toBe("error");
      expect(conn.errors[0]).toContain("Connection timed out");
      // タイムアウト後も transport を閉じ、孤児プロセスを残さない
      expect(mockTransportClose).toHaveBeenCalled();
    });

    it("connectClient keeps a disabled connection disconnected", async () => {
      const conn = new MCPConnection(options);
      const mockConnect = vi
        .spyOn(Client.prototype, "connect")
        .mockResolvedValue(undefined);
      vi.spyOn(Client.prototype, "getServerCapabilities").mockReturnValue({});
      vi.spyOn(StdioClientTransport.prototype, "close").mockResolvedValue(
        undefined,
      );

      const abortController = new AbortController();
      await conn.connectClient(false, abortController.signal);
      expect(conn.status).toBe("connected");

      await conn.disconnect(true);
      expect(conn.status).toBe("disabled");

      // forceRefresh でも disabled を接続しない(有効化は manager の役割)
      await conn.connectClient(true, abortController.signal);
      expect(conn.status).toBe("disabled");
      expect(mockConnect).toHaveBeenCalledTimes(1);
    });

    it.skip("should include stderr output in error message when stdio command fails", async () => {
      // Clear any existing mocks to ensure we get real behavior
      vi.restoreAllMocks();

      // Use a command that will definitely fail and produce stderr output
      const failingOptions: InternalStdioMcpOptions = {
        name: "failing-mcp",
        id: "failing-id",
        type: "stdio",
        command: "node",
        args: [
          "-e",
          "console.error('Custom error message from stderr'); process.exit(1);",
        ],
        timeout: 5000, // Give enough time for the command to run and fail
      };

      const conn = new MCPConnection(failingOptions);
      const abortController = new AbortController();

      await conn.connectClient(false, abortController.signal);

      expect(conn.status).toBe("error");
      expect(conn.errors).toHaveLength(1);
      expect(conn.errors[0]).toContain("Failed to connect");
      expect(conn.errors[0]).toContain("Process output:");
      expect(conn.errors[0]).toContain("STDERR:");
      expect(conn.errors[0]).toContain("Custom error message from stderr");
    });
  });

  describe.skip("actually connect to Filesystem MCP", () => {
    it("should connect and include correct tools", async () => {
      const conn = new MCPConnection({
        id: "filesystem",
        name: "Filesystem",
        type: "stdio",
        command: "npx",
        args: ["-y", "@modelcontextprotocol/server-filesystem", "."],
      });

      try {
        const abortController = new AbortController();
        await conn.connectClient(false, abortController.signal);
        expect(conn.status).toBe("connected");
      } finally {
        await conn.disconnect();
      }
    });
  });

  describe("resolveCommandForPlatform", () => {
    const baseOptions: InternalStdioMcpOptions = {
      name: "test-mcp",
      id: "test-id",
      type: "stdio",
      command: "npx",
      args: ["-y", "@modelcontextprotocol/server-filesystem", "."],
    };

    it("should NOT wrap with cmd.exe when Windows host connects to WSL remote", async () => {
      const mockIde = {
        getIdeInfo: vi.fn().mockResolvedValue({ remoteName: "wsl" }),
      } as any;

      const conn = new MCPConnection(baseOptions, { ide: mockIde });

      // Mock process.platform to be win32
      const originalPlatform = process.platform;
      Object.defineProperty(process, "platform", { value: "win32" });

      try {
        const result = await (conn as any).resolveCommandForPlatform("npx", [
          "-y",
          "test",
        ]);
        // Should NOT wrap with cmd.exe when in WSL
        expect(result.command).toBe("npx");
        expect(result.args).toEqual(["-y", "test"]);
      } finally {
        Object.defineProperty(process, "platform", { value: originalPlatform });
      }
    });

    it("should wrap with cmd.exe when Windows host is local (not WSL)", async () => {
      const mockIde = {
        getIdeInfo: vi.fn().mockResolvedValue({ remoteName: "" }),
      } as any;

      const conn = new MCPConnection(baseOptions, { ide: mockIde });

      const originalPlatform = process.platform;
      Object.defineProperty(process, "platform", { value: "win32" });

      try {
        const result = await (conn as any).resolveCommandForPlatform("npx", [
          "-y",
          "test",
        ]);
        // Should wrap with cmd.exe for local Windows
        expect(result.command).toBe("cmd.exe");
        expect(result.args).toEqual(["/c", "npx", "-y", "test"]);
      } finally {
        Object.defineProperty(process, "platform", { value: originalPlatform });
      }
    });

    it("should NOT wrap with cmd.exe on Linux regardless of batch command", async () => {
      const conn = new MCPConnection(baseOptions);

      const originalPlatform = process.platform;
      Object.defineProperty(process, "platform", { value: "linux" });

      try {
        const result = await (conn as any).resolveCommandForPlatform("npx", [
          "-y",
          "test",
        ]);
        expect(result.command).toBe("npx");
        expect(result.args).toEqual(["-y", "test"]);
      } finally {
        Object.defineProperty(process, "platform", { value: originalPlatform });
      }
    });

    it("should NOT wrap non-batch commands even on Windows", async () => {
      const mockIde = {
        getIdeInfo: vi.fn().mockResolvedValue({ remoteName: "" }),
      } as any;

      const conn = new MCPConnection(baseOptions, { ide: mockIde });

      const originalPlatform = process.platform;
      Object.defineProperty(process, "platform", { value: "win32" });

      try {
        const result = await (conn as any).resolveCommandForPlatform("python", [
          "script.py",
        ]);
        // python is not in WINDOWS_BATCH_COMMANDS, so no wrapping
        expect(result.command).toBe("python");
        expect(result.args).toEqual(["script.py"]);
      } finally {
        Object.defineProperty(process, "platform", { value: originalPlatform });
      }
    });
  });
});
