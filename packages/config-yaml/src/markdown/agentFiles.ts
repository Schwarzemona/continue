// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import * as YAML from "yaml";
import z from "zod";
import { parseMarkdownRule } from "./markdownToRule.js";

/* 
    Experimental/internal config format for agents
*/
const agentFileFrontmatterSchema = z.object({
  name: z.string().min(1, "Name cannot be empty"),
  description: z.string().optional(),
  model: z.string().optional(),
  tools: z.string().optional(), // TODO also accept yaml array
  rules: z.string().optional(), // TODO also accept yaml array
});
export type AgentFileFrontmatter = z.infer<typeof agentFileFrontmatterSchema>;

export type AgentFile = z.infer<typeof agentFileFrontmatterSchema> & {
  prompt: string;
};

/**
 * Parsed agent tool reference
 */
export interface AgentToolReference {
  /** MCP server slug (owner/package) or URL (https://...) if this is an MCP tool */
  mcpServer?: string;
  /** Specific tool name - either MCP tool name or built-in tool name */
  toolName?: string;
}

/**
 * Parsed agent tools configuration
 */
export interface ParsedAgentTools {
  /** All tool references */
  tools: AgentToolReference[];
  /** Unique MCP server slugs that need to be added to config */
  mcpServers: string[];
  /** Whether all built-in tools are allowed */
  allBuiltIn: boolean;
}

/**
 * Parses and validates an agent file from markdown content
 * Agent files must have frontmatter with at least a name
 */
export function parseAgentFile(content: string): AgentFile {
  const { frontmatter, markdown } = parseMarkdownRule(content);

  // YAML 由来のため name は型に反して null 等になりうる。従来の truthiness
  // 判定（null / 空文字 / false / 0 は名前なし、真値の非文字列は zod 側で
  // 無効として扱う）をそのまま保つ
  const rawName: unknown = frontmatter.name;
  if (
    rawName === undefined ||
    rawName === null ||
    rawName === "" ||
    rawName === false ||
    rawName === 0 ||
    (typeof rawName === "number" && Number.isNaN(rawName))
  ) {
    throw new Error(
      "エージェントファイルには 'name' フィールドを含む YAML フロントマターが必要です",
    );
  }

  const validationResult = agentFileFrontmatterSchema.safeParse(frontmatter);

  if (!validationResult.success) {
    const errorDetails = validationResult.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join(", ");
    throw new Error(
      `エージェントファイルのフロントマターが無効です: ${errorDetails}`,
    );
  }

  return {
    ...validationResult.data,
    prompt: markdown,
  };
}

/**
 * Serializes an Agent file back to markdown with YAML frontmatter
 */
export function serializeAgentFile(agentFile: AgentFile): string {
  const { prompt, ...frontmatter } = agentFile;

  // Filter out undefined values from frontmatter
  // 明示的に undefined が入った任意項目を除く（entries の型では値が string に
  // 推論され undefined が見えないため unknown として扱う）
  const cleanFrontmatter = Object.fromEntries(
    (Object.entries(frontmatter) as [string, unknown][]).filter(
      ([, value]) => value !== undefined,
    ),
  );

  const yamlFrontmatter = YAML.stringify(cleanFrontmatter).trim();

  return `---\n${yamlFrontmatter}\n---\n${prompt}`;
}

/**
 * Parse agent tools string into structured format
 *
 * Supports formats:
 * - owner/package - all tools from MCP server
 * - owner/package:tool_name - specific tool from MCP server
 * - https://mcp.url.com or http://mcp.url.com - all tools from URL-based MCP server
 * - https://mcp.url.com:tool_name - specific tool from URL-based MCP server
 * - ToolName or tool_name - built-in tool
 * - built_in - all built-in tools
 *
 * @param toolsString Comma-separated tools string
 * @returns Parsed tools configuration
 */
export function parseAgentFileTools(toolsString?: string): ParsedAgentTools {
  if (toolsString === undefined || toolsString.trim() === "") {
    return { tools: [], mcpServers: [], allBuiltIn: false };
  }

  const tools: AgentToolReference[] = [];
  const mcpServerSet = new Set<string>();
  let allBuiltIn = false;

  const toolRefs = toolsString
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  for (const toolRef of toolRefs) {
    if (toolRef === "built_in") {
      // Special keyword for all built-in tools
      allBuiltIn = true;
    } else if (
      toolRef.startsWith("http://") ||
      toolRef.startsWith("https://")
    ) {
      // URL-based MCP tool reference: "https://mcp.url.com" or "https://mcp.url.com:tool_name"
      const protocolEndIndex = toolRef.indexOf("://") + 3;
      const lastColonIndex = toolRef.lastIndexOf(":");

      // Check if there's a colon after the protocol
      if (lastColonIndex > protocolEndIndex) {
        const afterLastColon = toolRef.substring(lastColonIndex + 1);

        // Check if it's a port number (only digits), empty string, or a tool name
        if (/^\d+(?:$|[/?#])/.test(afterLastColon)) {
          // It's a port number, treat the whole thing as the server
          const mcpServer = toolRef;
          tools.push({ mcpServer });
          mcpServerSet.add(mcpServer);
        } else if (
          afterLastColon === "" ||
          /^[a-zA-Z0-9_-]+$/.test(afterLastColon)
        ) {
          // It's a tool name (or empty string)
          // Reject references with whitespace to prevent silent misconfigurations
          if (/\s/.test(toolRef)) {
            throw new Error(
              `無効な MCP ツール参照 "${toolRef}" です: コロン区切りのツール参照に空白を含めることはできません。 ` +
                `"https://server:tool_name" の形式で空白なしで指定してください。`,
            );
          }

          const mcpServer = toolRef.substring(0, lastColonIndex);
          const toolName = afterLastColon;

          tools.push({ mcpServer, toolName });
          mcpServerSet.add(mcpServer);
        } else {
          throw new Error(
            `無効な URL ベースの MCP ツール参照 "${toolRef}" です: 最後のコロン以降の部分は、ポート番号または有効なツール名（英数字、アンダースコア、ハイフン）である必要があります。`,
          );
        }
      } else {
        // No colon after the protocol, treat the whole thing as the server
        const mcpServer = toolRef;
        tools.push({ mcpServer });
        mcpServerSet.add(mcpServer);
      }
    } else if (toolRef.includes("/")) {
      // MCP tool reference: "owner/package" or "owner/package:tool_name"
      const colonIndex = toolRef.indexOf(":");

      if (colonIndex > 0) {
        // Specific tool: "owner/package:tool_name"
        // Reject references with whitespace to prevent silent misconfigurations
        if (/\s/.test(toolRef)) {
          throw new Error(
            `無効な MCP ツール参照 "${toolRef}" です: コロン区切りのツール参照に空白を含めることはできません。 ` +
              `"owner/slug:tool_name" の形式で空白なしで指定してください。`,
          );
        }

        const mcpServer = toolRef.substring(0, colonIndex);
        const toolName = toolRef.substring(colonIndex + 1);

        tools.push({ mcpServer, toolName });
        mcpServerSet.add(mcpServer);
      } else {
        // All tools from server: "owner/package"
        const mcpServer = toolRef;

        tools.push({ mcpServer });
        mcpServerSet.add(mcpServer);
      }
    } else {
      // Built-in tool
      tools.push({ toolName: toolRef });
    }
  }

  return {
    tools,
    mcpServers: Array.from(mcpServerSet),
    allBuiltIn,
  };
}

export function parseAgentFileRules(rules: string) {
  return rules
    .split(",")
    .map((r) => r.trim())
    .filter(Boolean);
}
