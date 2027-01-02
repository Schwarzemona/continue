// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
/* eslint-disable-next-line @typescript-eslint/ban-ts-comment -- fork: upstream module resolution requires ignoring this import error */
// @ts-ignore
import type { ChatCompletionTool } from "openai/resources.mjs";

import {
  firePostToolUse,
  firePostToolUseFailure,
  firePreToolUse,
} from "core/hooks/index.js";

import { getCliHookContext } from "../hooks/cliHooks.js";
import {
  SERVICE_NAMES,
  serviceContainer,
  services,
} from "../services/index.js";
import type { MCPServiceState, MCPTool } from "../services/types.js";
import { logger } from "../util/logger.js";

import { ALL_BUILT_IN_TOOLS } from "./allBuiltIns.js";
import { askQuestionTool } from "./askQuestion.js";
import { checkBackgroundJobTool } from "./checkBackgroundJob.js";
import { codebaseCliTool } from "./codebase.js";
import { countLinesCliTool } from "./countLines.js";
import { createDirCliTool } from "./createDir.js";
import { createRuleBlockCliTool } from "./createRuleBlock.js";
import { exitTool } from "./exit.js";
import { fetchTool } from "./fetch.js";
import { getDateCliTool } from "./getDate.js";
import {
  gitReadCliTools,
  gitWriteCliTools,
  isGitWorkspace,
} from "./gitTools.js";
import { globCliTool } from "./glob.js";
import { grepFileCliTool } from "./grepFile.js";
import { listFilesTool } from "./listFiles.js";
import { moveFileCliTool } from "./moveFile.js";
import { multiEditTool } from "./multiEdit.js";
import { readFileTool } from "./readFile.js";
import { readGrepFileCliTool } from "./readGrepFile.js";
import { readRangeTool } from "./readRange.js";
import { readTailCliTool } from "./readTail.js";
import { removeFileCliTool } from "./removeFile.js";
import { reportFailureTool } from "./reportFailure.js";
import { requestRuleTool } from "./requestRule.js";
import { runTerminalCommandTool } from "./runTerminalCommand.js";
import { checkIfRipgrepIsInstalled, searchCodeTool } from "./searchCode.js";
import { searchWebCliTool } from "./searchWeb.js";
import { skillsTool } from "./skills.js";
import { subagentTool } from "./subagent.js";
import { isBetaSubagentToolEnabled } from "./toolsConfig.js";
import type { ParameterSchema, PreprocessedToolCall } from "./types.js";
import type {
  Tool,
  ToolCall,
  ToolParametersSchema,
  ToolRunContext,
} from "./types.js";
import { writeChecklistTool } from "./writeChecklist.js";
import { writeFileTool } from "./writeFile.js";

export type { Tool, ToolCall, ToolParametersSchema };

/**
 * Extract the agent ID from the --id command line flag
 */
function getAgentIdFromArgs(): string | undefined {
  const args = process.argv;
  const idIndex = args.indexOf("--id");
  if (idIndex !== -1 && idIndex + 1 < args.length) {
    return args[idIndex + 1];
  }
  return undefined;
}

// Base tools that are always available
const BASE_BUILTIN_TOOLS: Tool[] = [
  readFileTool,
  writeFileTool,
  listFilesTool,
  runTerminalCommandTool,
  fetchTool,
  writeChecklistTool,
  checkBackgroundJobTool,
  askQuestionTool,
  // core の実装を再利用するツール（bridging は src/coreBridge/ 参照）
  readRangeTool,
  countLinesCliTool,
  createDirCliTool,
  removeFileCliTool,
  moveFileCliTool,
  readTailCliTool,
  grepFileCliTool,
  readGrepFileCliTool,
  getDateCliTool,
  createRuleBlockCliTool,
  searchWebCliTool,
  // embed 未設定時はツール内で明示エラーを返すため、常時公開する
  codebaseCliTool,
];

// ripgrep を使うツールはまとめて capability ゲートの下に置く
const BUILTIN_SEARCH_TOOLS: Tool[] = [searchCodeTool, globCliTool];

// Get all builtin tools including dynamic ones
export async function getAllAvailableTools(
  isHeadless: boolean,
): Promise<Tool[]> {
  const tools = [...BASE_BUILTIN_TOOLS];

  const isRipgrepInstalled = await checkIfRipgrepIsInstalled();
  if (isRipgrepInstalled) {
    tools.push(...BUILTIN_SEARCH_TOOLS);
  }

  // git ツールは git ワークスペースでのみ出す（git が無い場所では Terminal の方が正確なため）
  if (isGitWorkspace()) {
    tools.push(...gitReadCliTools, ...gitWriteCliTools);
  }

  // Add agent-specific tools if agent ID is present
  // (these require --id to function and will confuse the agent if unavailable)
  const agentId = getAgentIdFromArgs();
  if ((agentId ?? "") !== "") {
    tools.push(reportFailureTool);
  }

  // 編集ツールは multiEditTool のみを使用する
  // (モデル能力に応じた editTool へのフォールバックは行わない)
  tools.push(multiEditTool);

  if (isHeadless) {
    tools.push(exitTool);
  }

  if (isBetaSubagentToolEnabled()) {
    tools.push(await subagentTool());
  }

  tools.push(await skillsTool());

  // 要求可能なルールがある場合のみ公開する（requestRuleTool が undefined を返す）
  const requestRule = await requestRuleTool();
  if (requestRule) {
    tools.push(requestRule);
  }

  const mcpState = await serviceContainer.get<MCPServiceState>(
    SERVICE_NAMES.MCP,
  );
  tools.push(...mcpState.tools.map(convertMcpToolToContinueTool));

  return tools;
}

export function getToolDisplayName(toolName: string): string {
  const tool = ALL_BUILT_IN_TOOLS.find((t) => t.name === toolName);
  const displayName = tool?.displayName;
  return displayName !== undefined && displayName !== ""
    ? displayName
    : toolName;
}

export function extractToolCalls(
  response: string,
): { name: string; arguments: Record<string, unknown> }[] {
  const toolCallRegex = /<tool>([\s\S]*?)<\/tool>/g;
  const matches = [...response.matchAll(toolCallRegex)];

  const toolCalls: { name: string; arguments: Record<string, unknown> }[] = [];

  for (const match of matches) {
    try {
      const parsed: unknown = JSON.parse(match[1]);
      if (typeof parsed !== "object" || parsed === null) {
        continue;
      }
      const { name, arguments: args } = parsed as Record<string, unknown>;
      if (
        typeof name === "string" &&
        name !== "" &&
        typeof args === "object" &&
        args !== null &&
        !Array.isArray(args)
      ) {
        toolCalls.push({
          name,
          arguments: args as Record<string, unknown>,
        });
      }
    } catch {
      logger.error("Failed to parse tool call:", { toolCall: match[1] });
    }
  }

  return toolCalls;
}

export function convertToolToChatCompletionTool(
  tool: Tool,
): ChatCompletionTool {
  return {
    type: "function" as const,
    function: {
      name: tool.name,
      description: tool.description,
      parameters: {
        type: "object",
        required: tool.parameters.required,
        properties: tool.parameters.properties,
      },
    },
  };
}

export function convertMcpToolToContinueTool(mcpTool: MCPTool): Tool {
  return {
    name: mcpTool.name,
    displayName: mcpTool.name,
    description: mcpTool.description ?? "",
    parameters: {
      type: "object",
      properties: (mcpTool.inputSchema.properties ?? {}) as Record<
        string,
        ParameterSchema
      >,
      required: mcpTool.inputSchema.required,
    },
    readonly: undefined, // MCP tools don't have readonly property
    isBuiltIn: false,
    run: async (args: Record<string, unknown>) => {
      const result = await services.mcp.runTool(mcpTool.name, args);
      // content が undefined だと JSON.stringify は undefined を返す
      const serialized: unknown = JSON.stringify(result.content);
      return typeof serialized === "string" ? serialized : "";
    },
  };
}

export async function executeToolCall(
  toolCall: PreprocessedToolCall,
  options: { parallelToolCallCount: number } = { parallelToolCallCount: 1 },
): Promise<string> {
  logger.debug("Executing tool", {
    toolName: toolCall.name,
    arguments: toolCall.arguments,
    parallelToolCallCount: options.parallelToolCallCount,
  });

  // Track edits if Git AI is enabled (no-op if not enabled)
  await services.gitAiIntegration.trackToolUse(toolCall, "PreToolUse");

  const context: ToolRunContext = {
    toolCallId: toolCall.id,
    parallelToolCallCount: options.parallelToolCallCount,
  };

  // IMPORTANT: if preprocessed args are present, uses preprocessed args instead of original args
  // Preprocessed arg names may be different
  let args = toolCall.preprocessResult?.args ?? toolCall.arguments;

  const hookCtx = getCliHookContext();
  const pre = await firePreToolUse(hookCtx, toolCall.name, args, toolCall.id);
  if (pre.blocked) {
    return `フックによりブロックされました: ${pre.blockReason ?? "理由なし"}`;
  }
  if (pre.updatedInput) {
    args = pre.updatedInput;
  }

  let result: string;
  try {
    result = await toolCall.tool.run(args, context);
  } catch (error) {
    await firePostToolUseFailure(
      hookCtx,
      toolCall.name,
      args,
      toolCall.id,
      error instanceof Error ? error.message : String(error),
    );
    throw error;
  }

  const post = await firePostToolUse(
    hookCtx,
    toolCall.name,
    args,
    result,
    toolCall.id,
  );
  if ((post.additionalContext ?? "") !== "") {
    result = `${result}\n\n${post.additionalContext}`;
  }

  // Track edits if Git AI is enabled (no-op if not enabled)
  await services.gitAiIntegration.trackToolUse(toolCall, "PostToolUse");

  logger.debug("Tool execution completed", {
    toolName: toolCall.name,
    resultLength: result.length,
  });

  return result;
}

// Only checks top-level required
export function validateToolCallArgsPresent(toolCall: ToolCall, tool: Tool) {
  const requiredParams = tool.parameters.required ?? [];
  for (const paramName of requiredParams) {
    if (
      toolCall.arguments[paramName] === undefined ||
      toolCall.arguments[paramName] === null
    ) {
      throw new Error(
        `Required parameter "${paramName}" missing for tool "${toolCall.name}"`,
      );
    }
  }
}
