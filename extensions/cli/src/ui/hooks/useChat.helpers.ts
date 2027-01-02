// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import * as path from "node:path";

import type {
  ChatHistoryItem,
  MessageContent,
  MessagePart,
} from "core/index.js";
import { getLastNPathParts } from "core/util/uri.js";
import { bearerAuthHeaders } from "src/commands/serve.auth.js";
import { formatError } from "src/util/formatError.js";
import { logger } from "src/util/logger.js";
import { v4 as uuidv4 } from "uuid";

import {
  fireCliSessionEnd,
  fireCliSessionStart,
  setPendingSessionEndReason,
} from "../../hooks/cliHooks.js";
import { loadSession, startNewSession } from "../../session.js";

import { processImagePlaceholder } from "./useChat.imageProcessing.js";
import type { SlashCommandResult } from "./useChat.types.js";

/**
 * Initialize chat history
 */
export async function initChatHistory(
  resume?: boolean,
  _additionalRules?: string[],
): Promise<ChatHistoryItem[]> {
  if (resume === true) {
    const savedSession = loadSession();
    if (savedSession) {
      return savedSession.history;
    }
  }

  // Start with empty history - system message will be injected when needed
  return [];
}

/**
 * Handle /config command
 */
export function handleConfigCommand(onShowConfigSelector: () => void): void {
  onShowConfigSelector();
}

interface ProcessSlashCommandResultOptions {
  result: SlashCommandResult;
  chatHistory: ChatHistoryItem[];
  setChatHistory: React.Dispatch<React.SetStateAction<ChatHistoryItem[]>>;
  onShowConfigSelector: () => void;
  onShowModelSelector?: () => void;
  onShowMCPSelector?: () => void;
  onShowSessionSelector?: () => void;
  onShowJobsSelector?: () => void;
  onShowExportSelector?: () => void;
  onClear?: () => void;
}

/**
 * Process slash command results
 */
export function processSlashCommandResult({
  result,
  chatHistory,
  setChatHistory,
  onShowConfigSelector,
  onShowModelSelector,
  onShowMCPSelector,
  onShowSessionSelector,
  onShowJobsSelector,
  onShowExportSelector,
  onClear,
}: ProcessSlashCommandResultOptions): string | null {
  if (result.exit === true) {
    setPendingSessionEndReason("prompt_input_exit");
    void import("../../util/exit.js").then(({ gracefulExit }) =>
      gracefulExit(0),
    );
  }

  if (result.openMcpSelector === true) {
    onShowMCPSelector?.();
    return null;
  }

  if (result.openConfigSelector === true) {
    onShowConfigSelector();
    return null;
  }

  if (result.openModelSelector === true && onShowModelSelector !== undefined) {
    onShowModelSelector();
    return null;
  }

  if (
    result.openSessionSelector === true &&
    onShowSessionSelector !== undefined
  ) {
    onShowSessionSelector();
    return null;
  }

  if (result.openJobsSelector === true && onShowJobsSelector !== undefined) {
    onShowJobsSelector();
    return null;
  }

  if (
    result.openExportSelector === true &&
    onShowExportSelector !== undefined
  ) {
    onShowExportSelector();
    return null;
  }

  if (result.clear === true) {
    const systemMessage = chatHistory.find(
      (item) => item.message.role === "system",
    );
    const newHistory = systemMessage ? [systemMessage] : [];

    void fireCliSessionEnd("clear");
    // Start a new session with a new sessionId
    startNewSession(newHistory);
    void fireCliSessionStart("clear");

    setChatHistory(newHistory);

    // Reset intro message state to show it again after clearing
    if (onClear) {
      onClear();
    }

    if (result.output !== undefined && result.output !== "") {
      setChatHistory([
        {
          message: {
            role: "system",
            content: result.output,
          },
          contextItems: [],
        },
      ]);
    }
    return null;
  }

  if (result.diffContent !== undefined && result.diffContent !== "") {
    setChatHistory((prev) => [
      ...prev,
      {
        message: {
          role: "system",
          content: `Diff:\n${result.diffContent}`,
        },
        contextItems: [],
      },
    ]);
    return null;
  } else if (result.output !== undefined && result.output !== "") {
    setChatHistory((prev) => [
      ...prev,
      {
        message: {
          role: "system",
          content: result.output ?? "",
        },
        contextItems: [],
      },
    ]);
    return null;
  }

  return result.newInput !== undefined && result.newInput !== ""
    ? result.newInput
    : null;
}

/**
 * Format message with attached files and images - returns a complete ChatHistoryItem
 */
export async function formatMessageWithFiles(
  message: string,
  attachedFiles: { path: string; content: string }[],
  imageMap?: Map<string, Buffer>,
): Promise<ChatHistoryItem> {
  // Convert attached files to context items
  const contextItems = attachedFiles.map((file) => ({
    id: {
      providerTitle: "file",
      itemId: uuidv4(),
    },
    content: file.content,
    name: path.basename(file.path),
    description: getLastNPathParts(file.path, 2),
    uri: {
      type: "file" as const,
      value: `file://${file.path}`,
    },
  }));

  // Process message content for images
  let messageContent: MessageContent = message;

  if (imageMap && imageMap.size > 0) {
    const messageParts: MessagePart[] = [];
    let textContent = message;

    // Replace image placeholders with image parts
    for (const [placeholder, originalImageBuffer] of imageMap.entries()) {
      const result = await processImagePlaceholder(
        placeholder,
        originalImageBuffer,
        textContent,
        messageParts,
      );
      textContent = result.textContent;
    }

    // Add any remaining text
    if (textContent) {
      messageParts.push({
        type: "text",
        text: textContent,
      });
    }

    // Use message parts if we have images, otherwise keep as string
    if (messageParts.length > 0) {
      messageContent = messageParts;
    }
  }

  return {
    message: {
      role: "user",
      content: messageContent,
    },
    contextItems,
  };
}

interface HandleSpecialCommandsOptions {
  message: string;
  isRemoteMode: boolean;
  remoteUrl?: string;
  onShowConfigSelector: () => void;
  exit: () => void;
  onShowDiff?: (diffContent: string) => void;
  onShowStatusMessage?: (message: string) => void;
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
async function handleRemoteDiffCommand(
  remoteUrl: string,
  onShowDiff?: (diffContent: string) => void,
): Promise<void> {
  try {
    const response = await fetch(`${remoteUrl}/diff`, {
      headers: bearerAuthHeaders(),
    });
    if (!response.ok) {
      throw new Error(`Failed to fetch diff: ${response.statusText}`);
    }

    const responseData: unknown = await response.json();
    const diffContent = extractDiffContent(responseData);

    if (onShowDiff) {
      onShowDiff(diffContent);
    }
  } catch (error) {
    logger.error("Failed to fetch diff from remote server:", error);
    if (onShowDiff) {
      onShowDiff(`Error: Failed to fetch diff - ${formatError(error)}`);
    }
  }
}

/**
 * Handle /apply command in remote mode
 */
async function handleRemoteApplyCommand(
  remoteUrl: string,
  onShowStatusMessage?: (message: string) => void,
): Promise<void> {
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
      if (onShowStatusMessage) {
        onShowStatusMessage("No changes to apply");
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

      if (onShowStatusMessage) {
        onShowStatusMessage(
          "✓ Successfully applied diff to local working tree",
        );
      }
    } catch (gitError) {
      if (onShowStatusMessage) {
        onShowStatusMessage(`✗ Failed to apply diff: ${formatError(gitError)}`);
      }
    }
  } catch (error) {
    logger.error("Failed to fetch diff from remote server:", error);
    if (onShowStatusMessage) {
      onShowStatusMessage(`✗ Failed to fetch diff: ${formatError(error)}`);
    }
  }
}

/**
 * Handle special TUI commands
 */
export async function handleSpecialCommands({
  message,
  isRemoteMode,
  remoteUrl,
  onShowConfigSelector,
  exit,
  onShowDiff,
  onShowStatusMessage,
}: HandleSpecialCommandsOptions): Promise<boolean> {
  const trimmedMessage = message.trim();

  // Special handling for /config command in TUI
  if (trimmedMessage === "/config") {
    handleConfigCommand(onShowConfigSelector);
    return true;
  }

  // Handle /exit command in remote mode
  if (
    isRemoteMode &&
    remoteUrl !== undefined &&
    remoteUrl !== "" &&
    trimmedMessage === "/exit"
  ) {
    const { handleRemoteExit } = await import("./useChat.remote.helpers.js");
    await handleRemoteExit(remoteUrl, exit);
    return true;
  }

  // Handle /diff command in remote mode - show overlay instead of adding to history
  if (
    isRemoteMode &&
    remoteUrl !== undefined &&
    remoteUrl !== "" &&
    (trimmedMessage === "/diff" || trimmedMessage.startsWith("/diff "))
  ) {
    await handleRemoteDiffCommand(remoteUrl, onShowDiff);
    return true;
  }

  // Handle /apply command in remote mode - show temporary status message
  if (
    isRemoteMode &&
    remoteUrl !== undefined &&
    remoteUrl !== "" &&
    (trimmedMessage === "/apply" || trimmedMessage.startsWith("/apply "))
  ) {
    await handleRemoteApplyCommand(remoteUrl, onShowStatusMessage);
    return true;
  }

  return false;
}
