// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ModelConfig } from "@continuedev/config-yaml";
import type { BaseLlmApi } from "@continuedev/openai-adapters";
import type { ChatHistoryItem, ToolCallState, ToolStatus } from "core/index.js";
import { ALL_BUILT_IN_TOOLS } from "src/tools/allBuiltIns.js";
import { logger } from "src/util/logger.js";

import { services } from "../../services/index.js";
import { generateAndApplySessionTitle } from "../../sessionTitle.js";
import type { StreamCallbacks } from "../../stream/streamChatResponse.types.js";
import type { ToolCallPreview } from "../../tools/types.js";

import type { ActivePermissionRequest } from "./useChat.types.js";

interface CreateStreamCallbacksOptions {
  setChatHistory: React.Dispatch<React.SetStateAction<ChatHistoryItem[]>>;
  setActivePermissionRequest: React.Dispatch<
    React.SetStateAction<ActivePermissionRequest | null>
  >;
  llmApi?: BaseLlmApi;
  model?: ModelConfig;
}

// テスト等でサービスが未初期化・差し替えられている場合に備え、
// 型が保証する形を unknown 経由で検証してから ready 判定する
function isChatHistoryServiceReady(): boolean {
  const svc: unknown = services.chatHistory;
  if (
    typeof svc !== "object" ||
    svc === null ||
    !("isReady" in svc) ||
    typeof svc.isReady !== "function"
  ) {
    return false;
  }
  const isReady = svc.isReady as () => unknown;
  return isReady.call(svc) === true;
}

/**
 * Create stream callbacks for chat response
 */
export function createStreamCallbacks(
  options: CreateStreamCallbacksOptions,
): Omit<Required<StreamCallbacks>, "onReasoning"> {
  const { setChatHistory, setActivePermissionRequest, llmApi, model } = options;

  const handleContentComplete = async (content: string): Promise<void> => {
    // Do not add assistant messages via service; handleToolCalls is the single writer
    // For environments where the service isn't ready (unit tests), update local state only
    try {
      const useService = isChatHistoryServiceReady();
      if (!useService && content !== "") {
        setChatHistory((prev) => [
          ...prev,
          {
            contextItems: [],
            message: {
              role: "assistant",
              content,
              isStreaming: false,
            },
          },
        ]);
      }
    } catch (error) {
      logger.error("Failed to update chat history", { error });
    }
    // Generate session title after first assistant response.
    // 競合・重複・無効化設定の扱いは sessionTitle 側に集約している
    if (content !== "" && llmApi !== undefined && model !== undefined) {
      let history: ChatHistoryItem[] = [];
      try {
        const svc = services.chatHistory;
        if (isChatHistoryServiceReady()) {
          history = svc.getHistory();
        }
      } catch {
        /* noop */
      }
      await generateAndApplySessionTitle({
        history,
        assistantResponse: content,
        llmApi,
        model,
      });
    }
  };

  return {
    onContent: (_: string) => {},

    onContentComplete: (content: string) => {
      void handleContentComplete(content);
    },

    onToolStart: (toolName: string, toolArgs?: unknown) => {
      // TODO service should always be ready, get rid of this code. If it's not ready throw error

      // When ChatHistoryService is ready, let handleToolCalls add entries
      if (isChatHistoryServiceReady()) return;

      // 従来の `toolArgs || {}` と等価に、falsy な引数は空オブジェクトにする
      const toolArgsJson = JSON.stringify(
        toolArgs === undefined ||
          toolArgs === null ||
          toolArgs === false ||
          toolArgs === "" ||
          toolArgs === 0 ||
          Number.isNaN(toolArgs)
          ? {}
          : toolArgs,
      );

      // Fallback (service not ready): create a local assistant message representing the tool call
      setChatHistory((prev) => {
        const newHistory = [...prev];

        const toolCallId = `tool_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
        const toolCallState: ToolCallState = {
          toolCallId,
          toolCall: {
            id: toolCallId,
            type: "function",
            function: {
              name: toolName,
              arguments: toolArgsJson,
            },
          },
          status: "calling",
          parsedArgs: toolArgs,
        };

        newHistory.push({
          message: {
            role: "assistant",
            content: "",
            toolCalls: [
              {
                id: toolCallId,
                type: "function",
                function: {
                  name: toolName,
                  arguments: toolArgsJson,
                },
              },
            ],
          },
          contextItems: [],
          toolCallStates: [toolCallState],
        });

        return newHistory;
      });
    },

    onToolResult: (result: string, toolName: string, status: ToolStatus) => {
      // When service is ready, it updates tool results; avoid duplicate local updates
      if (isChatHistoryServiceReady()) return;

      // Fallback (service not ready): update local UI-only state
      setChatHistory((prev) => {
        const newHistory = [...prev];

        for (let i = newHistory.length - 1; i >= 0; i--) {
          const item = newHistory[i];
          if (item.toolCallStates) {
            const toolState = item.toolCallStates.find(
              (ts) =>
                ts.toolCall.function.name === toolName &&
                (ts.status === "calling" || ts.status === "generated"),
            );

            if (toolState) {
              toolState.status = status;
              toolState.output = [
                {
                  content: result,
                  name: `Tool Result: ${toolName}`,
                  description: "Tool execution result",
                },
              ];
              break;
            }
          }
        }

        return newHistory;
      });
    },

    onToolError: (error: string, toolName?: string) => {
      // When service is ready, handleToolCalls adds error entries; avoid duplicate local updates
      if (isChatHistoryServiceReady()) return;

      setChatHistory((prev) => {
        const newHistory = [...prev];

        if (toolName !== undefined && toolName !== "") {
          for (let i = newHistory.length - 1; i >= 0; i--) {
            const item = newHistory[i];
            if (item.toolCallStates) {
              const toolState = item.toolCallStates.find(
                (ts) =>
                  ts.toolCall.function.name === toolName &&
                  (ts.status === "calling" || ts.status === "generated"),
              );

              if (toolState) {
                toolState.status = "errored";
                toolState.output = [
                  {
                    content: error,
                    name: `Tool Error: ${toolName}`,
                    description: "Tool execution error",
                  },
                ];
                break;
              }
            }
          }
        } else {
          // General error message
          newHistory.push({
            message: {
              role: "system",
              content: error,
            },
            contextItems: [],
          });
        }

        return newHistory;
      });
    },

    onToolPermissionRequest: (
      toolName: string,
      toolArgs: unknown,
      requestId: string,
      toolCallPreview?: ToolCallPreview[],
    ) => {
      // Check if this tool has dynamic evaluation
      const tool = ALL_BUILT_IN_TOOLS.find((t) => t.name === toolName);
      const toolValue: unknown = tool;
      const evaluate: unknown =
        typeof toolValue === "object" &&
        toolValue !== null &&
        "evaluateToolCallPolicy" in toolValue
          ? toolValue.evaluateToolCallPolicy
          : undefined;
      const hasDynamicEvaluation = typeof evaluate === "function";

      setActivePermissionRequest({
        toolName,
        toolArgs,
        requestId,
        toolCallPreview,
        hasDynamicEvaluation,
      });
    },

    onSystemMessage: (message: string) => {
      try {
        const svc = services.chatHistory;
        if (isChatHistoryServiceReady()) {
          svc.addSystemMessage(message);
          return;
        }
      } catch {
        /* noop */
      }
      // Fallback to local state if service unavailable
      setChatHistory((prev) => [
        ...prev,
        {
          message: {
            role: "system",
            content: message,
          },
          contextItems: [],
        },
      ]);
    },
  };
}

interface ExecuteStreamingOptions {
  chatHistory: ChatHistoryItem[];
  model: ModelConfig | undefined;
  llmApi: BaseLlmApi | undefined;
  controller: AbortController;
  streamCallbacks: StreamCallbacks;
}

/**
 * Execute streaming chat response
 */
export async function executeStreaming({
  chatHistory,
  model,
  llmApi,
  controller,
  streamCallbacks,
}: ExecuteStreamingOptions): Promise<void> {
  const { streamChatResponse } =
    await import("../../stream/streamChatResponse.js");

  if (model !== undefined && llmApi !== undefined) {
    // 圧縮済みの履歴選択(cutoff 以降 + 復元された要約)は streamChatResponse 側で適用する
    await streamChatResponse(
      chatHistory,
      model,
      llmApi,
      controller,
      streamCallbacks,
    );

    // Service-driven streaming; history updates occur via ChatHistoryService
  }
}
