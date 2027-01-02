// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import type { ContextItem, McpUiState, Tool, ToolCall, ToolExtras } from "..";
import { MCPManagerSingleton } from "../context/mcp/MCPManagerSingleton";
import type { ContinueErrorReason } from "../util/errors";
import { ContinueError, getErrorMessage } from "../util/errors";
import { canParseUrl } from "../util/url";
import {
  firePostToolUse,
  firePostToolUseFailure,
  firePreToolUse,
  isHooksEnabled,
  type HookContext,
} from "../hooks";
import { BuiltInToolNames } from "./builtIn";

import { codebaseToolImpl } from "./implementations/codebaseTool";
import { countLinesImpl } from "./implementations/countLines";
import { createDirImpl } from "./implementations/createDir";
import { createNewFileImpl } from "./implementations/createNewFile";
import { createRuleBlockImpl } from "./implementations/createRuleBlock";
import { fetchUrlContentImpl } from "./implementations/fetchUrlContent";
import { getDateImpl } from "./implementations/getDate";
import { getErrorsImpl } from "./implementations/getErrors";
import { getTerminalOutputImpl } from "./implementations/getTerminalOutput";
import { gitBranchImpl } from "./implementations/gitBranch";
import { gitCheckoutImpl } from "./implementations/gitCheckout";
import { gitCommitImpl } from "./implementations/gitCommit";
import { gitDiffImpl } from "./implementations/gitDiff";
import { gitLogImpl } from "./implementations/gitLog";
import { gitPullImpl } from "./implementations/gitPull";
import { gitPushImpl } from "./implementations/gitPush";
import { gitShowImpl } from "./implementations/gitShow";
import { gitStatusImpl } from "./implementations/gitStatus";
import { fileGlobSearchImpl } from "./implementations/globSearch";
import { grepFileImpl } from "./implementations/grepFile";
import { grepSearchImpl } from "./implementations/grepSearch";
import { lsToolImpl } from "./implementations/lsTool";
import { moveFileImpl } from "./implementations/moveFile";
import { readCurrentlyOpenFileImpl } from "./implementations/readCurrentlyOpenFile";
import { readFileImpl } from "./implementations/readFile";
import { readFileRangeImpl } from "./implementations/readFileRange";
import { readFileTailImpl } from "./implementations/readFileTail";
import { readGrepFileImpl } from "./implementations/readGrepFile";
import { readSkillImpl } from "./implementations/readSkill";
import { removeFileImpl } from "./implementations/removeFile";
import { requestRuleImpl } from "./implementations/requestRule";
import { runTerminalCommandImpl } from "./implementations/runTerminalCommand";
import { searchWebImpl } from "./implementations/searchWeb";
import { spawnSubagentImpl } from "./implementations/spawnSubagent";
import { writeChecklistImpl } from "./implementations/writeChecklist";
import { coerceArgsToSchema, safeParseToolCallArgs } from "./parseArgs";

async function callHttpTool(
  url: string,
  args: Record<string, unknown>,
  extras: ToolExtras,
): Promise<ContextItem[]> {
  // ToolExtras.fetch は index.d.ts で Promise<any> と定義されているため、
  // 境界で unknown を経て Response として受け直す。
  const response = (await extras.fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      arguments: args,
    }),
  })) as unknown as Response;

  const data: unknown = await response.json();

  if (!response.ok) {
    throw new Error(
      `ツール呼び出しに失敗しました (${url}):\n${JSON.stringify(data)}`,
    );
  }

  const output: unknown =
    typeof data === "object" && data !== null && "output" in data
      ? data.output
      : undefined;
  if (!Array.isArray(output)) {
    throw new Error(
      `ツール呼び出しの応答形式が不正です (${url}): output が配列ではありません`,
    );
  }
  // output の各要素までは検証しない（HTTP ツール応答の境界として型を付ける）。
  return output as ContextItem[];
}

export function encodeMCPToolUri(mcpId: string, toolName: string): string {
  return `mcp://${encodeURIComponent(mcpId)}/${encodeURIComponent(toolName)}`;
}

export function decodeMCPToolUri(uri: string): [string, string] | null {
  const url = new URL(uri);
  if (url.protocol !== "mcp:") {
    return null;
  }
  return [
    decodeURIComponent(url.hostname),
    decodeURIComponent(url.pathname).slice(1), // to remove leading '/'
  ];
}

async function callToolFromUri(
  uri: string,
  args: Record<string, unknown>,
  extras: ToolExtras,
): Promise<{
  contextItems: ContextItem[];
  mcpUiState?: McpUiState;
}> {
  const parseable = canParseUrl(uri);
  if (!parseable) {
    throw new Error(`無効な URI です: ${uri}`);
  }
  const parsedUri = new URL(uri);

  switch (parsedUri.protocol) {
    case "http:":
    case "https:":
      return {
        contextItems: await callHttpTool(uri, args, extras),
      };
    case "mcp:": {
      const decoded = decodeMCPToolUri(uri);
      if (!decoded) {
        throw new Error(`無効な MCP ツール URI です: ${uri}`);
      }
      const [mcpId, toolName] = decoded;
      const client = MCPManagerSingleton.getInstance().getConnection(mcpId);

      if (!client) {
        throw new Error("MCP 接続が見つかりませんでした");
      }
      const coercedArgs = coerceArgsToSchema(
        args,
        extras.tool.function.parameters,
      );
      const response = await client.client.callTool(
        {
          name: toolName,
          arguments: coercedArgs,
        },
        CallToolResultSchema,
        { timeout: client.options.timeout },
      );

      if (response.isError === true) {
        throw new Error(JSON.stringify(response.content));
      }

      let mcpUiState: McpUiState | undefined = undefined;
      const uiResourceUri =
        extras.tool.mcpMeta?.ui?.resourceUri !== undefined &&
        extras.tool.mcpMeta.ui.resourceUri !== ""
          ? extras.tool.mcpMeta.ui.resourceUri
          : extras.tool.mcpMeta?.["ui/resourceUri"];
      if (uiResourceUri !== undefined && uiResourceUri !== "") {
        try {
          const resource = await client.getResource(uiResourceUri);
          // only single content supported for UI for now
          if (resource.contents.length > 0) {
            for (const c of resource.contents) {
              if ("text" in c && typeof c.text === "string") {
                mcpUiState = {
                  content: c,
                };
              }
            }
          }

          if (!mcpUiState) {
            console.error(
              "Invalid MCP UI resource content",
              JSON.stringify(resource),
            );
          }
        } catch (e) {
          console.error("Error fetching MCP UI resource", e);
        }
      }

      const contextItems: ContextItem[] = [];
      // MCP SDK の callTool 応答では content が unknown になるため、
      // 要素ごとに形を検証してから取り出す。
      const content: unknown = response.content;
      const items: unknown[] = Array.isArray(content) ? content : [];
      for (const rawItem of items) {
        const item: Record<string, unknown> =
          typeof rawItem === "object" && rawItem !== null
            ? (rawItem as Record<string, unknown>)
            : {};
        if (item.type === "text") {
          contextItems.push({
            name: extras.tool.displayTitle,
            description: "Tool output",
            content: typeof item.text === "string" ? item.text : "",
            icon: extras.tool.faviconUrl,
          });
        } else if (item.type === "resource") {
          // TODO resource change subscribers https://modelcontextprotocol.io/docs/concepts/resources
          const resource: Record<string, unknown> =
            typeof item.resource === "object" && item.resource !== null
              ? (item.resource as Record<string, unknown>)
              : {};
          if (typeof resource.blob === "string" && resource.blob !== "") {
            contextItems.push({
              name: extras.tool.displayTitle,
              description: "MCP Item Error",
              content:
                "Error: tool call received unsupported blob resource item",
              icon: extras.tool.faviconUrl,
            });
          }
          // TODO account for mimetype? // const mimeType = resource.mimeType
          // const uri = resource.uri;
          contextItems.push({
            name: extras.tool.displayTitle,
            description: "Tool output",
            // blob リソースには text が無いため空文字に落とす
            // （従来は undefined が content に入っていた）。
            content: typeof resource.text === "string" ? resource.text : "",
            icon: extras.tool.faviconUrl,
          });
        } else {
          contextItems.push({
            name: extras.tool.displayTitle,
            description: "MCP Item Error",
            content: `Error: tool call received unsupported item of type "${String(item.type)}"`,
            icon: extras.tool.faviconUrl,
          });
        }
      }
      return { contextItems, mcpUiState };
    }
    default:
      throw new Error(
        `サポートされていないプロトコルです: ${parsedUri.protocol}`,
      );
  }
}

// 組み込みツール全種を switch で列挙しており complexity 40。
// 網羅列挙自体が目的のため、閾値超過を明示して許容する。
// eslint-disable-next-line complexity
export async function callBuiltInTool(
  functionName: string,
  args: Record<string, unknown>,
  extras: ToolExtras,
): Promise<ContextItem[]> {
  // `functionName` は LLM 応答や設定由来の文字列。case は組み込みツール名の enum で
  // 列挙しているため、比較を enum 同士へ絞る。組み込みツール名でない値は default で扱う。
  switch (functionName as BuiltInToolNames) {
    case BuiltInToolNames.ReadFile:
      return readFileImpl(args, extras);
    case BuiltInToolNames.ReadFileRange:
      return readFileRangeImpl(args, extras);
    case BuiltInToolNames.CreateNewFile:
      return createNewFileImpl(args, extras);
    case BuiltInToolNames.MoveFile:
      return moveFileImpl(args, extras);
    case BuiltInToolNames.RemoveFile:
      return removeFileImpl(args, extras);
    case BuiltInToolNames.CreateDir:
      return createDirImpl(args, extras);
    case BuiltInToolNames.GrepFile:
      return grepFileImpl(args, extras);
    case BuiltInToolNames.CountLines:
      return countLinesImpl(args, extras);
    case BuiltInToolNames.ReadFileTail:
      return readFileTailImpl(args, extras);
    case BuiltInToolNames.ReadGrepFile:
      return readGrepFileImpl(args, extras);
    case BuiltInToolNames.GitShow:
      return gitShowImpl(args, extras);
    case BuiltInToolNames.GitStatus:
      return gitStatusImpl(args, extras);
    case BuiltInToolNames.GitLog:
      return gitLogImpl(args, extras);
    case BuiltInToolNames.GitDiff:
      return gitDiffImpl(args, extras);
    case BuiltInToolNames.GitBranch:
      return gitBranchImpl(args, extras);
    case BuiltInToolNames.GitCheckout:
      return gitCheckoutImpl(args, extras);
    case BuiltInToolNames.GitCommit:
      return gitCommitImpl(args, extras);
    case BuiltInToolNames.GitPull:
      return gitPullImpl(args, extras);
    case BuiltInToolNames.GitPush:
      return gitPushImpl(args, extras);
    case BuiltInToolNames.GetErrors:
      return getErrorsImpl(args, extras);
    case BuiltInToolNames.GetTerminalOutput:
      return getTerminalOutputImpl(args, extras);
    case BuiltInToolNames.GetDate:
      return getDateImpl(args, extras);
    case BuiltInToolNames.GrepSearch:
      return grepSearchImpl(args, extras);
    case BuiltInToolNames.FileGlobSearch:
      return fileGlobSearchImpl(args, extras);
    case BuiltInToolNames.RunTerminalCommand:
      return runTerminalCommandImpl(args, extras);
    case BuiltInToolNames.SearchWeb:
      return searchWebImpl(args, extras);
    case BuiltInToolNames.FetchUrlContent:
      return fetchUrlContentImpl(args, extras);
    case BuiltInToolNames.LSTool:
      return lsToolImpl(args, extras);
    case BuiltInToolNames.ReadCurrentlyOpenFile:
      return readCurrentlyOpenFileImpl(args, extras);
    case BuiltInToolNames.CreateRuleBlock:
      return createRuleBlockImpl(args, extras);
    case BuiltInToolNames.RequestRule:
      return requestRuleImpl(args, extras);
    case BuiltInToolNames.CodebaseTool:
      return codebaseToolImpl(args, extras);
    case BuiltInToolNames.ReadSkill:
      return readSkillImpl(args, extras);
    case BuiltInToolNames.WriteChecklist:
      return writeChecklistImpl(args, extras);
    case BuiltInToolNames.SpawnSubagent:
      return spawnSubagentImpl(args, extras);
    // クライアント側で実行されるツールは core では実行できない
    case BuiltInToolNames.AskQuestion:
    case BuiltInToolNames.EditExistingFile:
    case BuiltInToolNames.MultiEdit:
    case BuiltInToolNames.SingleFindAndReplace:
    default:
      throw new Error(`ツール "${functionName}" が見つかりませんでした`);
  }
}

// Handles calls for core/non-client tools
// Returns an error context item if the tool call fails
// Note: Edit tool is handled on client
export async function callTool(
  tool: Tool,
  toolCall: ToolCall,
  extras: ToolExtras,
): Promise<{
  contextItems: ContextItem[];
  errorMessage: string | undefined;
  errorReason?: ContinueErrorReason;
  mcpUiState?: McpUiState;
}> {
  let hookCtx: HookContext | undefined;
  let hookArgs: Record<string, unknown> | undefined;
  try {
    let args = safeParseToolCallArgs(toolCall);
    hookArgs = args;

    if (isHooksEnabled()) {
      const workspaceDirs = await extras.ide.getWorkspaceDirs();
      // ワークスペースが無いと undefined になる
      const workspaceDir = workspaceDirs.at(0);
      hookCtx = { cwd: workspaceDir ?? process.cwd() };
      const pre = await firePreToolUse(
        hookCtx,
        tool.function.name,
        args,
        extras.toolCallId ?? toolCall.id,
      );
      if (pre.blocked) {
        return {
          contextItems: [],
          errorMessage: `フックによりブロックされました: ${pre.blockReason ?? "理由なし"}`,
        };
      }
      if (pre.updatedInput) {
        args = pre.updatedInput;
        hookArgs = args;
      }
    }

    const { contextItems, mcpUiState } =
      tool.uri !== undefined && tool.uri !== ""
        ? await callToolFromUri(tool.uri, args, extras)
        : {
            contextItems: await callBuiltInTool(
              tool.function.name,
              args,
              extras,
            ),
          };

    if (hookCtx) {
      const post = await firePostToolUse(
        hookCtx,
        tool.function.name,
        args,
        contextItems.map((item) => item.content).join("\n"),
        extras.toolCallId ?? toolCall.id,
      );
      if (
        post.additionalContext !== undefined &&
        post.additionalContext !== ""
      ) {
        contextItems.push({
          name: "フック",
          description: "Hook additional context",
          content: post.additionalContext,
        });
      }
    }
    if (tool.faviconUrl !== undefined && tool.faviconUrl !== "") {
      contextItems.forEach((item) => {
        item.icon = tool.faviconUrl;
      });
    }

    return {
      contextItems,
      errorMessage: undefined,
      mcpUiState,
    };
  } catch (e) {
    // getErrorMessage が Error / string / その他を文字列化する。
    // ContinueError は instanceof で判定して reason を取り出す。
    const errorMessage = getErrorMessage(e);
    const errorReason: ContinueErrorReason | undefined =
      e instanceof ContinueError ? e.reason : undefined;

    if (hookCtx) {
      await firePostToolUseFailure(
        hookCtx,
        tool.function.name,
        hookArgs,
        extras.toolCallId ?? toolCall.id,
        errorMessage,
      );
    }

    return {
      contextItems: [],
      errorMessage,
      errorReason,
    };
  }
}
