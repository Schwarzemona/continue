// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { isRecord } from "core/context/unknownValue.js";
import type {
  AssistantChatMessage,
  ChatHistoryItem,
  ChatMessage,
  ContextItem,
  ToolStatus,
  Usage,
} from "core/index.js";
import {
  findLatestSummaryIndex,
  getLlmHistory,
} from "core/util/compactionCutoff.js";
import { createHistoryItem } from "core/util/messageConversion.js";

import { loadSessionById, updateSessionHistory } from "../session.js";
import { formatError, stringifyJson } from "../util/formatError.js";
import { logger } from "../util/logger.js";

import { BaseService } from "./BaseService.js";

/**
 * core の createHistoryItem のラッパー。core/dist の .d.ts が ../index.js を
 * 解決できず戻り値が error 型になるため、ここで型を付け直す。
 * contextItems は id なしの ContextItem も受け付ける既存挙動を保つ。
 */
function createCliHistoryItem(
  message: ChatMessage,
  contextItems: ContextItem[] = [],
  toolCallStates?: ChatHistoryItem["toolCallStates"],
): ChatHistoryItem {
  return createHistoryItem(
    message,
    contextItems,
    toolCallStates,
  ) as ChatHistoryItem;
}

/**
 * addAssistantMessage が受け付ける tool call の形。
 * ChatCompletion 形式（function.name / function.arguments）と、
 * 内部形式（name / arguments オブジェクト）の両方を受ける既存挙動を表す。
 */
export interface AssistantToolCallInput {
  id: string;
  type?: string;
  name?: string;
  arguments?: unknown;
  function?: {
    name?: string;
    arguments?: unknown;
  };
  extra_content?: unknown;
}

/**
 * State managed by the ChatHistoryService
 */
export interface ChatHistoryState {
  history: ChatHistoryItem[];
  compactionIndex: number | null;
  sessionId: string;
  isRemoteMode: boolean;
}

/**
 * Service for managing chat history as the single source of truth
 * Provides immutable updates and automatic React integration via events
 */
export class ChatHistoryService extends BaseService<ChatHistoryState> {
  // Simple undo/redo stacks for history snapshots
  private readonly past: ChatHistoryItem[][] = [];
  private future: ChatHistoryItem[][] = [];
  // Memoized snapshot for referential stability in getState()
  private _memoSnapshot: {
    stateRef: ChatHistoryState | null;
    historyRef: ChatHistoryItem[] | null;
    snapshot: ChatHistoryState | null;
  } = { stateRef: null, historyRef: null, snapshot: null };

  constructor() {
    super("ChatHistoryService", {
      history: [],
      compactionIndex: null,
      sessionId: "",
      isRemoteMode: false,
    });
    this.setMaxListeners(50);
  }

  private setHistoryInternal(
    history: ChatHistoryItem[],
    options: {
      recordUndo?: boolean;
      compactionIndex?: number | null;
      persist?: boolean; // set to false to skip persistence (rare)
    } = {},
  ): void {
    const { recordUndo = true, compactionIndex, persist } = options;
    const prev = this.currentState.history;
    if (recordUndo) {
      this.past.push([...prev]);
      this.future = [];
    }
    this.setState({
      history: [...history],
      compactionIndex:
        compactionIndex === undefined
          ? this.findCompactionIndex(history)
          : compactionIndex,
    });

    if (this.currentState.isRemoteMode) {
      // Skip persistence in remote mode
    } else if (persist !== false) {
      updateSessionHistory(history);
    }
  }

  /**
   * Initialize the service with optional session
   * If no session is provided, we delay session creation until content is added
   */
  async doInitialize(
    session?: unknown,
    isRemoteMode = false,
  ): Promise<ChatHistoryState> {
    // セッションは JSON 由来のため、形を検証してから使う
    const sessionRecord = isRecord(session) ? session : undefined;
    // history の要素までは検証せず、配列であることだけを確認して寄せる
    const history: ChatHistoryItem[] =
      sessionRecord !== undefined && Array.isArray(sessionRecord.history)
        ? (sessionRecord.history as ChatHistoryItem[])
        : [];
    const sessionId =
      sessionRecord !== undefined && typeof sessionRecord.sessionId === "string"
        ? sessionRecord.sessionId
        : undefined;

    logger.debug("Initializing ChatHistoryService", {
      sessionId,
      historyLength:
        sessionRecord !== undefined && Array.isArray(sessionRecord.history)
          ? sessionRecord.history.length
          : undefined,
      isRemoteMode,
    });

    if (sessionRecord !== undefined) {
      return {
        history,
        compactionIndex: this.findCompactionIndex(history),
        // sessionId が文字列でないセッションは従来そのまま入っていたが、
        // 状態の型（string）に合わせて空文字へ寄せる
        sessionId: sessionId ?? "",
        isRemoteMode,
      };
    }

    return {
      history: [],
      compactionIndex: null,
      sessionId: "",
      isRemoteMode,
    };
  }

  /**
   * Add a user message to the history
   */
  addUserMessage(
    content: string,
    contextItems: ContextItem[] = [],
  ): ChatHistoryItem {
    const newMessage = createCliHistoryItem(
      {
        role: "user",
        content,
      },
      contextItems,
    );

    const newHistory = [...this.currentState.history, newMessage];
    this.setHistoryInternal(newHistory);

    logger.debug("Added user message", {
      contentLength: content.length,
      contextItemCount: contextItems.length,
      newHistoryLength: newHistory.length,
    });

    return newMessage;
  }

  /**
   * Add an assistant message to the history
   */
  addAssistantMessage(
    content: string,
    toolCalls?: AssistantToolCallInput[],
    usage?: unknown,
  ): ChatHistoryItem {
    const message: AssistantChatMessage = {
      role: "assistant",
      content,
    };

    if (toolCalls !== undefined && toolCalls.length > 0) {
      // 入力は ChatCompletion 形式としてそのまま保存する既存挙動を保つ
      message.toolCalls = toolCalls as NonNullable<
        AssistantChatMessage["toolCalls"]
      >;
    }

    if (typeof usage === "object" && usage !== null) {
      // usage は API の生形式（snake_case）で保存する既存挙動。
      // core の Usage 型とは形が違うため境界で寄せる
      message.usage = usage as Usage;
    }

    const toolCallStates = toolCalls?.map((tc) => {
      const id = tc.id;
      const name = tc.function?.name ?? tc.name ?? "";
      // Prefer explicit string arguments; otherwise stringify object arguments
      let rawArgStr: string;
      if (typeof tc.arguments === "string") {
        rawArgStr = tc.arguments;
      } else if (typeof tc.function?.arguments === "string") {
        rawArgStr = tc.function.arguments;
      } else if (tc.arguments === undefined) {
        // 非文字列 arguments は従来 String() で "[object Object]" になっていたため、
        // オブジェクトは JSON として読める形にする
        rawArgStr =
          tc.function?.arguments === undefined
            ? "{}"
            : formatError(tc.function.arguments);
      } else {
        // JSON.stringify が undefined を返す値（関数等）は空オブジェクト扱いにする
        const stringified = stringifyJson(tc.arguments);
        rawArgStr = stringified ?? "{}";
      }

      // parsedArgs: prefer object, else parse the string if possible
      let parsedArgs: unknown;
      if (typeof tc.arguments === "object" && tc.arguments !== null) {
        parsedArgs = tc.arguments;
      } else {
        try {
          const parsed: unknown = JSON.parse(rawArgStr);
          parsedArgs = parsed;
        } catch {
          parsedArgs = {};
        }
      }

      return {
        toolCallId: id,
        toolCall: {
          id,
          type: "function" as const,
          function: {
            name,
            arguments: rawArgStr,
          },
        },
        status: "generated" as const,
        parsedArgs,
      };
    });

    const newMessage = createCliHistoryItem(message, [], toolCallStates);
    const newHistory = [...this.currentState.history, newMessage];
    this.setHistoryInternal(newHistory);

    logger.debug("Added assistant message", {
      contentLength: content.length,
      toolCallCount: toolCalls?.length ?? 0,
      newHistoryLength: newHistory.length,
    });

    return newMessage;
  }

  /**
   * Add a thinking (reasoning) message to the history.
   * llama.cpp等のreasoning_contentを保持するため、assistantメッセージの直前に置く。
   * 送信時には後続のassistantメッセージの `reasoning_content` へマージされる。
   * Anthropic等は signature を持つため、一緒に保持して往復させる。
   */
  addThinkingMessage(content: string, signature?: string): ChatHistoryItem {
    const newMessage = createCliHistoryItem({
      role: "thinking",
      content,
      ...(signature !== undefined && signature !== "" ? { signature } : {}),
    });

    const newHistory = [...this.currentState.history, newMessage];
    this.setHistoryInternal(newHistory);

    logger.debug("Added thinking message", {
      contentLength: content.length,
      hasSignature: signature !== undefined && signature !== "",
      newHistoryLength: newHistory.length,
    });

    return newMessage;
  }

  /**
   * Add a system message to the history
   */
  addSystemMessage(content: string): ChatHistoryItem {
    const newMessage = createCliHistoryItem({
      role: "system",
      content,
    });

    const newHistory = [...this.currentState.history, newMessage];
    this.setHistoryInternal(newHistory);

    logger.debug("Added system message", {
      contentLength: content.length,
      newHistoryLength: newHistory.length,
    });

    return newMessage;
  }

  /**
   * Add a generic history item
   */
  addHistoryItem(item: ChatHistoryItem): ChatHistoryItem {
    const newHistory = [...this.currentState.history, item];
    this.setHistoryInternal(newHistory);

    logger.debug("Added history item", {
      role: item.message.role,
      newHistoryLength: newHistory.length,
    });

    return item;
  }

  /**
   * Update a tool call state within a message
   */
  updateToolCallState(
    messageIndex: number,
    toolCallId: string,
    updates: Partial<{
      status: ToolStatus;
      output: ContextItem[];
    }>,
  ): void {
    const newHistory = [...this.currentState.history];
    const message = newHistory.at(messageIndex);

    if (message?.toolCallStates === undefined) {
      logger.warn("No tool call states found at message index", {
        messageIndex,
        toolCallId,
      });
      return;
    }

    const toolState = message.toolCallStates.find(
      (ts) => ts.toolCallId === toolCallId,
    );

    if (!toolState) {
      logger.warn("Tool call state not found", {
        messageIndex,
        toolCallId,
        availableIds: message.toolCallStates.map((ts) => ts.toolCallId),
      });
      return;
    }

    // Create a new message with updated tool state (immutable)
    newHistory[messageIndex] = {
      ...message,
      toolCallStates: message.toolCallStates.map((ts) =>
        ts.toolCallId === toolCallId ? { ...ts, ...updates } : ts,
      ),
    };

    this.setHistoryInternal(newHistory);

    logger.debug("Updated tool call state", {
      messageIndex,
      toolCallId,
      updates,
    });
  }

  /**
   * Add a tool result to the history
   */
  addToolResult(
    toolCallId: string,
    result: string,
    status: ToolStatus = "done",
  ): void {
    // Find the last assistant message with this tool call
    let targetIndex = -1;
    for (let i = this.currentState.history.length - 1; i >= 0; i--) {
      const item = this.currentState.history[i];
      if (item.message.role === "assistant" && item.toolCallStates) {
        const hasToolCall = item.toolCallStates.some(
          (ts) => ts.toolCallId === toolCallId,
        );
        if (hasToolCall) {
          targetIndex = i;
          break;
        }
      }
    }

    if (targetIndex >= 0) {
      this.updateToolCallState(targetIndex, toolCallId, {
        status,
        output: [
          {
            content: result,
            name: "Tool Result",
            description: "Tool execution result",
          },
        ],
      });
    } else {
      logger.warn("Could not find message for tool result", { toolCallId });
    }
  }

  /**
   * Update a tool's status (e.g., set to "calling" immediately on approval)
   */
  updateToolStatus(toolCallId: string, status: ToolStatus): void {
    // Find the last assistant message with this tool call
    let targetIndex = -1;
    for (let i = this.currentState.history.length - 1; i >= 0; i--) {
      const item = this.currentState.history[i];
      if (item.message.role === "assistant" && item.toolCallStates) {
        const hasToolCall = item.toolCallStates.some(
          (ts) => ts.toolCallId === toolCallId,
        );
        if (hasToolCall) {
          targetIndex = i;
          break;
        }
      }
    }

    if (targetIndex >= 0) {
      this.updateToolCallState(targetIndex, toolCallId, { status });
    } else {
      logger.warn("Could not find message for tool status update", {
        toolCallId,
        status,
      });
    }
  }

  /**
   * Perform compaction on the history
   */
  compact(newHistory: ChatHistoryItem[], compactionIndex: number): void {
    this.setHistoryInternal(newHistory, { compactionIndex });

    logger.debug("Compacted history", {
      oldLength: this.currentState.history.length,
      newLength: newHistory.length,
      compactionIndex,
    });
  }

  /**
   * Clear the chat history
   */
  clear(): void {
    this.setHistoryInternal([], { compactionIndex: null });

    logger.debug("Cleared chat history");
  }

  /**
   * Load a session into the service
   */
  async loadSession(sessionId: string): Promise<void> {
    const session = loadSessionById(sessionId);
    if (session) {
      // Load new history without recording undo; set sessionId separately
      this.setHistoryInternal(session.history, { recordUndo: false });
      this.setState({ sessionId: session.sessionId });

      logger.debug("Loaded session", {
        sessionId,
        historyLength: session.history.length,
      });
    } else {
      logger.warn("Session not found", { sessionId });
    }
  }

  /**
   * Get an immutable copy of the current history
   */
  getHistory(): ChatHistoryItem[] {
    return [...this.currentState.history];
  }

  /**
   * Get history for LLM (considering compaction)
   * 最新要約より後ろだけを採用し、要約は先頭の user メッセージとして復元する
   */
  getHistoryForLLM(): ChatHistoryItem[] {
    // core/dist の .d.ts が ../index.js を解決できず戻り値が error 型になるため寄せる
    return getLlmHistory(this.currentState.history) as ChatHistoryItem[];
  }

  /**
   * Set the entire history (for remote mode or special cases)
   */
  setHistory(history: ChatHistoryItem[]): void {
    this.setHistoryInternal(history);
    logger.debug("Set entire history", {
      historyLength: history.length,
    });
  }

  /**
   * Update compaction index
   */
  setCompactionIndex(index: number | null): void {
    this.setState({
      compactionIndex: index,
    });

    logger.debug("Updated compaction index", { index });
  }

  /**
   * Find compaction index in history (最新の要約保持項目)
   */
  private findCompactionIndex(history: ChatHistoryItem[]): number | null {
    return findLatestSummaryIndex(history) ?? null;
  }

  // Undo/Redo API
  canUndo(): boolean {
    return this.past.length > 0;
  }

  canRedo(): boolean {
    return this.future.length > 0;
  }

  undo(): void {
    if (!this.canUndo()) return;
    const prev = this.past.pop();
    if (!prev) return;
    this.future.push([...this.currentState.history]);
    this.setHistoryInternal(prev, { recordUndo: false });
  }

  redo(): void {
    if (!this.canRedo()) return;
    const next = this.future.pop();
    if (!next) return;
    this.past.push([...this.currentState.history]);
    this.setHistoryInternal(next, { recordUndo: false });
  }

  /**
   * Get current session ID
   */
  getSessionId(): string {
    return this.currentState.sessionId;
  }

  /**
   * Check if in remote mode
   */
  isRemoteMode(): boolean {
    return this.currentState.isRemoteMode;
  }

  /**
   * Set remote mode
   */
  setRemoteMode(isRemote: boolean): void {
    this.setState({
      isRemoteMode: isRemote,
    });
  }

  /**
   * Override getState to ensure deep immutability for history array
   */
  getState(): ChatHistoryState {
    const stateRef = this.currentState;
    const historyRef = stateRef.history;

    // If neither the state object nor the history reference changed,
    // return the same memoized snapshot to preserve referential stability
    if (
      this._memoSnapshot.snapshot &&
      this._memoSnapshot.stateRef === stateRef &&
      this._memoSnapshot.historyRef === historyRef
    ) {
      return this._memoSnapshot.snapshot;
    }

    // Build a memoized snapshot object with getters to:
    // - keep the outer object reference stable when unchanged
    // - return a fresh copy of history on each access to prevent external mutation
    const snapshot = {} as ChatHistoryState;
    Object.defineProperties(snapshot, {
      history: {
        enumerable: true,
        get: () => [...stateRef.history],
      },
      compactionIndex: {
        enumerable: true,
        get: () => stateRef.compactionIndex,
      },
      sessionId: {
        enumerable: true,
        get: () => stateRef.sessionId,
      },
      isRemoteMode: {
        enumerable: true,
        get: () => stateRef.isRemoteMode,
      },
    });

    this._memoSnapshot = { stateRef, historyRef, snapshot };
    return snapshot;
  }
}
