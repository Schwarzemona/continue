// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ChatHistoryItem } from "core/index.js";

import { bearerAuthHeaders } from "../../commands/serve.auth.js";
import { services } from "../../services/index.js";
import { formatError } from "../../util/formatError.js";
import { logger } from "../../util/logger.js";

import type { RemoteServerState } from "./useChat.types.js";

function historiesEqual(a: ChatHistoryItem[], b: ChatHistoryItem[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (JSON.stringify(a[i]) !== JSON.stringify(b[i])) return false;
  }
  return true;
}

/**
 * Poll remote server for state updates
 */
async function pollRemoteServerState(
  remoteUrl: string,
): Promise<RemoteServerState | null> {
  try {
    const response = await fetch(`${remoteUrl}/state`, {
      headers: bearerAuthHeaders(),
    });
    if (!response.ok) {
      throw new Error(`Failed to fetch state: ${response.statusText}`);
    }
    const data: unknown = await response.json();
    // リモート応答 JSON の最低限の形(session / isProcessing / messageQueueLength)を検証する
    if (
      typeof data !== "object" ||
      data === null ||
      !("session" in data) ||
      typeof data.session !== "object" ||
      data.session === null ||
      !("isProcessing" in data) ||
      typeof data.isProcessing !== "boolean" ||
      !("messageQueueLength" in data) ||
      typeof data.messageQueueLength !== "number"
    ) {
      logger.error("Failed to poll server state: invalid response shape");
      return null;
    }
    return data as RemoteServerState;
  } catch (error) {
    logger.error("Failed to poll server state:", error);
    return null;
  }
}

interface SetupRemotePollingOptions {
  remoteUrl: string;
  setIsWaitingForResponse: React.Dispatch<React.SetStateAction<boolean>>;
  responseStartTime: number | null;
  setResponseStartTime: React.Dispatch<React.SetStateAction<number | null>>;
}

/**
 * Setup remote mode polling
 */
export function setupRemotePolling({
  remoteUrl,
  setIsWaitingForResponse,
  responseStartTime,
  setResponseStartTime,
}: SetupRemotePollingOptions): () => void {
  let isPolling = false;
  const mountState: { isMounted: boolean } = { isMounted: true };
  const isStillMounted = (): boolean => mountState.isMounted;

  const pollServerState = async () => {
    if (!mountState.isMounted || isPolling) return;
    isPolling = true;

    try {
      const state = await pollRemoteServerState(remoteUrl);
      if (state !== null && isStillMounted()) {
        updateStateFromRemote({
          state,
          setIsWaitingForResponse,
          responseStartTime,
          setResponseStartTime,
        });
      }
    } finally {
      isPolling = false;
    }
  };

  // Start polling immediately
  void pollServerState();

  // Set up interval for continuous polling
  const pollInterval = setInterval(() => void pollServerState(), 500);

  return () => {
    mountState.isMounted = false;
    clearInterval(pollInterval);
  };
}

interface UpdateStateFromRemoteOptions {
  state: RemoteServerState;
  setIsWaitingForResponse: React.Dispatch<React.SetStateAction<boolean>>;
  responseStartTime: number | null;
  setResponseStartTime: React.Dispatch<React.SetStateAction<number | null>>;
}

/**
 * Update local state from remote server state
 */
function updateStateFromRemote({
  state,
  setIsWaitingForResponse,
  responseStartTime,
  setResponseStartTime,
}: UpdateStateFromRemoteOptions): void {
  // Update chat history from server - now using session.history directly
  // リモート応答 JSON は型が保証しないため、session/history の形を unknown で検証する
  const sessionValue: unknown = state.session;
  const historyValue: unknown =
    typeof sessionValue === "object" &&
    sessionValue !== null &&
    "history" in sessionValue
      ? sessionValue.history
      : undefined;
  if (Array.isArray(historyValue)) {
    const newHistory = historyValue as ChatHistoryItem[];
    // Let ChatHistoryService own the history and emit updates to UI
    if (!services.chatHistory.isRemoteMode()) {
      services.chatHistory.setRemoteMode(true);
    }
    // Avoid redundant updates: only set when history actually changed
    try {
      const current = services.chatHistory.getHistory();
      const changed = !historiesEqual(current, newHistory);
      if (changed) services.chatHistory.setHistory(newHistory);
    } catch {
      // As a fallback, attempt to set history (service may handle no-op)
      services.chatHistory.setHistory(newHistory);
    }
  }

  // Update processing state
  setIsWaitingForResponse(state.isProcessing || false);
  if (
    state.isProcessing &&
    (responseStartTime === null ||
      responseStartTime === 0 ||
      Number.isNaN(responseStartTime))
  ) {
    setResponseStartTime(Date.now());
  } else if (
    !state.isProcessing &&
    responseStartTime !== null &&
    responseStartTime !== 0 &&
    !Number.isNaN(responseStartTime)
  ) {
    setResponseStartTime(null);
  }
}

/**
 * Handle /exit command in remote mode
 */
export async function handleRemoteExit(
  remoteUrl: string,
  exit: () => void,
): Promise<void> {
  try {
    const response = await fetch(`${remoteUrl}/exit`, {
      method: "POST",
      headers: bearerAuthHeaders(),
    });

    if (response.ok) {
      try {
        services.chatHistory.addSystemMessage(
          "Remote environment is shutting down...",
        );
      } catch (err) {
        logger.error("Failed to add system message", err);
      }
      setTimeout(() => {
        exit();
      }, 1000);
    } else {
      const text = await response.text();
      logger.error("Remote shutdown failed:", text);
      try {
        services.chatHistory.addSystemMessage(
          "Failed to shutdown remote environment",
        );
      } catch {
        /* noop */
      }
    }
  } catch (error) {
    logger.error("Failed to send exit request to remote server:", error);
    try {
      services.chatHistory.addSystemMessage(
        "Error: Failed to connect to remote server for shutdown",
      );
    } catch {
      /* noop */
    }
  }
}

interface HandleRemoteMessageOptions {
  remoteUrl: string;
  messageContent: string;
}

/**
 * Send message to remote server
 */
export async function handleRemoteMessage({
  remoteUrl,
  messageContent,
}: HandleRemoteMessageOptions): Promise<void> {
  try {
    const response = await fetch(`${remoteUrl}/message`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...bearerAuthHeaders(),
      },
      body: JSON.stringify({ message: messageContent }),
    });

    if (!response.ok) {
      const errorData: unknown = await response.json();
      const errorMessage =
        typeof errorData === "object" &&
        errorData !== null &&
        "error" in errorData &&
        typeof errorData.error === "string" &&
        errorData.error !== ""
          ? errorData.error
          : "Failed to send message";
      try {
        services.chatHistory.addSystemMessage(`Error: ${errorMessage}`);
      } catch {
        /* noop */
      }
    }
    // State will be updated by polling
  } catch (error) {
    logger.error("Failed to send message to remote server:", error);
    try {
      services.chatHistory.addSystemMessage(
        "Error: Failed to connect to remote server",
      );
    } catch {
      /* noop */
    }
  }
}

// リモート応答 JSON から diff 文字列だけを取り出す(型が保証しない外部入力)
function extractDiffContent(data: unknown): string {
  return typeof data === "object" &&
    data !== null &&
    "diff" in data &&
    typeof data.diff === "string"
    ? data.diff
    : "";
}

/**
 * Handle /diff command in remote mode
 */
export async function handleRemoteDiff(remoteUrl: string): Promise<void> {
  try {
    const response = await fetch(`${remoteUrl}/diff`, {
      headers: bearerAuthHeaders(),
    });
    if (!response.ok) {
      throw new Error(`Failed to fetch diff: ${response.statusText}`);
    }

    const responseData: unknown = await response.json();
    const diffContent = extractDiffContent(responseData);

    if (diffContent.trim() === "") {
      try {
        services.chatHistory.addSystemMessage("No changes to display");
      } catch {
        /* noop */
      }
      return;
    }

    try {
      services.chatHistory.addSystemMessage(`Diff:\n${diffContent}`);
    } catch {
      /* noop */
    }
  } catch (error) {
    logger.error("Failed to fetch diff from remote server:", error);
    try {
      services.chatHistory.addSystemMessage(
        `Failed to fetch diff: ${formatError(error)}`,
      );
    } catch {
      /* noop */
    }
  }
}

/**
 * Handle /apply command in remote mode
 */
export async function handleRemoteApply(remoteUrl: string): Promise<void> {
  try {
    const response = await fetch(`${remoteUrl}/diff`, {
      headers: bearerAuthHeaders(),
    });
    if (!response.ok) {
      throw new Error(`Failed to fetch diff: ${response.statusText}`);
    }

    const responseData: unknown = await response.json();
    const diffContent = extractDiffContent(responseData);

    if (diffContent.trim() === "") {
      try {
        services.chatHistory.addSystemMessage("No changes to apply");
      } catch {
        /* noop */
      }
      return;
    }

    // Apply the diff using git apply
    const { execFileSync } = await import("child_process");

    try {
      execFileSync("git", ["apply"], {
        input: diffContent,
        stdio: ["pipe", "pipe", "pipe"],
      });

      try {
        services.chatHistory.addSystemMessage(
          "Successfully applied diff to local working tree",
        );
      } catch {
        /* noop */
      }
    } catch (gitError) {
      try {
        services.chatHistory.addSystemMessage(
          `Failed to apply diff: ${formatError(gitError)}`,
        );
      } catch {
        /* noop */
      }
    }
  } catch (error) {
    logger.error("Failed to fetch diff from remote server:", error);
    try {
      services.chatHistory.addSystemMessage(
        `Failed to fetch diff: ${formatError(error)}`,
      );
    } catch {
      /* noop */
    }
  }
}
