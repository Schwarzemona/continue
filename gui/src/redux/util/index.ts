// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ToolCallState, ToolStatus } from "core";
import type { ChatHistoryItemWithMessageId } from "../slices/sessionSlice";
import type { RootState } from "../store";

/**
 * Checks if there are any current tool calls in the most recent assistant message.
 *
 * @param chatHistory - The chat history array from Redux state
 * @returns True if there are any current tool calls, false otherwise
 */
export function hasCurrentToolCalls(
  chatHistory: RootState["session"]["history"],
): boolean {
  return findAllCurToolCalls(chatHistory).length > 0;
}

/**
 * Finds current tool calls with a specific status.
 *
 * @param chatHistory - The chat history array from Redux state
 * @param status - The tool call status to filter by
 * @returns Array of tool call states with the specified status
 */
export function findAllCurToolCallsByStatus(
  chatHistory: RootState["session"]["history"],
  status: ToolStatus,
): ToolCallState[] {
  return findAllCurToolCalls(chatHistory).filter(
    (toolCall) => toolCall.status === status,
  );
}

/**
 * Finds all current tool calls from the most recent assistant message with tool call states.
 *
 * @param chatHistory - The chat history array from Redux state
 * @returns An array of all current tool call states, or empty array if none found
 */
export function findAllCurToolCalls(
  chatHistory: RootState["session"]["history"],
): ToolCallState[] {
  // Find the most recent assistant message that has tool call states
  let seenAssistantMessage = false;
  let passedAssistantMessage = false;
  for (let i = chatHistory.length - 1; i >= 0; i--) {
    const item = chatHistory[i];
    if (item.message.role === "user") {
      return [];
    }
    if (item.message.role === "assistant" || item.message.role === "thinking") {
      seenAssistantMessage = true;
      if (item.toolCallStates && item.toolCallStates.length > 0) {
        return item.toolCallStates;
      }
    } else if (seenAssistantMessage) {
      passedAssistantMessage = true;
    }
    if (passedAssistantMessage) {
      return [];
    }
  }
  return [];
}

/**
 * assistant の最終回答がまだ揃っていないことを示す tool call 状態。
 * "calling"(編集ツールの apply 待機)や "generated"(承認待ち)はターン途中である。
 */
const UNRESOLVED_TOOL_STATUSES: ToolStatus[] = [
  "generating",
  "generated",
  "calling",
];

/**
 * Checks whether the current assistant turn still has tool calls that have not
 * reached a terminal state.
 *
 * 直近のターンに未完了の tool call が残っている場合、assistant の最終回答は
 * まだ出力されていない。タイトル生成や圧縮など「ターン完了」を前提とする
 * 処理はこれらの完了まで保留する。
 *
 * @param chatHistory - The chat history array from Redux state
 * @returns True if any current tool call is still generating/generated/calling
 */
export function hasUnresolvedToolCalls(
  chatHistory: RootState["session"]["history"],
): boolean {
  return findAllCurToolCalls(chatHistory).some((toolCall) =>
    UNRESOLVED_TOOL_STATUSES.includes(toolCall.status),
  );
}

/**
 * Finds a specific tool call by its ID anywhere in the chat history.
 *
 * @param chatHistory - The chat history array from Redux state
 * @param toolCallId - The unique identifier of the tool call to find
 * @returns The tool call state with the matching ID, or undefined if not found
 */
export function findToolCallById(
  chatHistory: RootState["session"]["history"],
  toolCallId: string,
): ToolCallState | undefined {
  for (let i = chatHistory.length - 1; i >= 0; i--) {
    const item = chatHistory[i];
    if (item.toolCallStates) {
      const toolCallState = item.toolCallStates.find(
        (state) => state.toolCallId === toolCallId,
      );
      if (toolCallState) {
        return toolCallState;
      }
    }
  }

  return undefined;
}

export function findChatHistoryItemByToolCallId(
  chatHistory: RootState["session"]["history"],
  toolCallId: string,
): ChatHistoryItemWithMessageId | undefined {
  return chatHistory.findLast(
    (item) =>
      item.message.role === "tool" && item.message.toolCallId === toolCallId,
  );
}
