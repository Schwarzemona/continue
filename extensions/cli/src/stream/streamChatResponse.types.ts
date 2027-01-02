// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { CompletionOptions } from "@continuedev/config-yaml";
import type { ToolStatus } from "core/index.js";
import type { ChatCompletionCreateParamsStreaming } from "openai/resources.mjs";

import type { ToolCallPreview } from "../tools/types.js";

/** LLM API の usage オブジェクト（snake_case の生形式）。未知フィールドは保持する */
export interface StreamUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  prompt_tokens_details?: {
    cache_read_tokens?: number;
    cache_write_tokens?: number;
    [key: string]: unknown;
  } | null;
  /** セッション保存用に後付けするモデル名とコスト */
  model?: string;
  cost_cents?: number;
  [key: string]: unknown;
}

export interface StreamCallbacks {
  onContent?: (content: string) => void;
  /** llama.cpp等のreasoning_contentチャネル(推論文)のライブ配信 */
  onReasoning?: (content: string) => void;
  onContentComplete?: (content: string) => void;
  onToolStart?: (toolName: string, toolArgs?: any) => void;
  onToolResult?: (result: string, toolName: string, status: ToolStatus) => void;
  onToolError?: (error: string, toolName?: string) => void;
  onToolPermissionRequest?: (
    toolName: string,
    toolArgs: any,
    requestId: string,
    preview?: ToolCallPreview[],
  ) => void;
  onSystemMessage?: (message: string) => void;
}

export function getDefaultCompletionOptions(
  opts?: CompletionOptions,
): Partial<ChatCompletionCreateParamsStreaming> {
  if (!opts) return {};
  return {
    max_tokens: opts.maxTokens,
    temperature: opts.temperature,
    frequency_penalty: opts.frequencyPenalty,
    presence_penalty: opts.presencePenalty,
    top_p: opts.topP,
  };
}
