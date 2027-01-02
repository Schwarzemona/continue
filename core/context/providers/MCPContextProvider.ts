// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { BaseContextProvider } from "../";
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
  ContextSubmenuItem,
  LoadSubmenuItemsArgs,
} from "../../";
import { MCPManagerSingleton } from "../mcp/MCPManagerSingleton";
import { asRecord, isRecord, stringValue } from "../unknownValue.js";

type MCPContextProviderOptions = {
  mcpId?: string;
  serverName?: string;
  submenuItems?: ContextSubmenuItem[];
};

function parseSubmenuItems(value: unknown): ContextSubmenuItem[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter(isRecord).map((item) => ({
    id: stringValue(item.id) ?? "",
    title: stringValue(item.title) ?? "",
    description: stringValue(item.description) ?? "",
    icon: stringValue(item.icon),
    metadata: item.metadata,
  }));
}

class MCPContextProvider extends BaseContextProvider<MCPContextProviderOptions> {
  static description: ContextProviderDescription = {
    title: "mcp",
    displayTitle: "MCP",
    description: "MCP リソース",
    type: "submenu",
    renderInlineAs: "",
  };
  override get description(): ContextProviderDescription {
    return {
      title: `${MCPContextProvider.description.title}-${this.options.mcpId ?? ""}`,
      displayTitle:
        this.options.serverName !== undefined && this.options.serverName !== ""
          ? `${this.options.serverName} のリソース`
          : "MCP",
      renderInlineAs: "",
      description: "MCP リソース",
      type: "submenu",
    };
  }

  static encodeMCPResourceId(mcpId: string, uri: string): string {
    return JSON.stringify({ mcpId, uri });
  }

  static decodeMCPResourceId(mcpResourceId: string): {
    mcpId: string;
    uri: string;
  } {
    const parsed: unknown = JSON.parse(mcpResourceId);
    if (
      !isRecord(parsed) ||
      typeof parsed.mcpId !== "string" ||
      typeof parsed.uri !== "string"
    ) {
      throw new Error("MCP リソース ID の形式が不正です");
    }
    return { mcpId: parsed.mcpId, uri: parsed.uri };
  }

  constructor(options?: unknown) {
    const record = asRecord(options);
    super({
      ...record,
      mcpId: stringValue(record.mcpId),
      serverName: stringValue(record.serverName),
      submenuItems: parseSubmenuItems(record.submenuItems),
    });
  }

  /**
   * Continue experimentally supports resource templates (https://modelcontextprotocol.io/docs/concepts/resources#resource-templates)
   * by allowing specifically just the "query" variable in the template, which we will update with the full input of the user in the input box
   */
  private insertInputToUriTemplate(uri: string, query: string): string {
    const TEMPLATE_VAR = "query";
    if (uri.includes(`{${TEMPLATE_VAR}}`)) {
      // Sending an empty string will result in an error, so we instead send "null"
      const queryOrNull = query.trim() === "" ? "null" : query;
      return uri.replace(`{${TEMPLATE_VAR}}`, encodeURIComponent(queryOrNull));
    }
    return uri;
  }

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    const { mcpId, uri } = MCPContextProvider.decodeMCPResourceId(query);

    const connection = MCPManagerSingleton.getInstance().getConnection(mcpId);
    if (!connection) {
      throw new Error(`MCP 接続 "${mcpId}" が見つかりません`);
    }

    const resourceuri = this.insertInputToUriTemplate(uri, extras.fullInput);
    const { contents } = await connection.getResource(resourceuri);

    // map は同期で全要素を生成するため Promise.all は不要で、結果だけを Promise で包む。
    // 本体の throw は async 関数 getContextItems の rejection になる（従来と同じ）。
    return Promise.resolve(
      contents.map((resource) => {
        if (!("text" in resource) || typeof resource.text !== "string") {
          throw new Error(
            "Continue は現在 MCP からのテキストリソースのみをサポートしています",
          );
        }
        return {
          name: resource.uri,
          description: resource.uri,
          content: resource.text,
          uri: {
            type: "url",
            value: resource.uri,
          },
        };
      }),
    );
  }

  loadSubmenuItems(_args: LoadSubmenuItemsArgs): Promise<ContextSubmenuItem[]> {
    return Promise.resolve(
      (this.options.submenuItems ?? []).map((item) => ({
        ...item,
        id: JSON.stringify({
          mcpId: this.options.mcpId,
          uri: item.id,
        }),
      })),
    );
  }
}

export default MCPContextProvider;
