// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ModelConfig } from "@continuedev/config-yaml";
import type { BaseLlmApi } from "@continuedev/openai-adapters";
import chalk from "chalk";
import type { ChatHistoryItem, Session } from "core";
import { fireUserPromptSubmit } from "core/hooks/index.js";

import { compactChatHistory } from "../compaction.js";
import { getCliHookContext } from "../hooks/cliHooks.js";
import { processCommandFlags } from "../flags/flagProcessor.js";
import { safeStderr, safeStdout } from "../init.js";
import { configureLogger } from "../logger.js";
import * as logging from "../logging.js";
import { initializeServices, services } from "../services/index.js";
import { serviceContainer } from "../services/ServiceContainer.js";
import type {
  AgentFileServiceState,
  ModelServiceState,
} from "../services/types.js";
import { SERVICE_NAMES } from "../services/types.js";
import { loadSession, updateSessionHistory } from "../session.js";
import {
  generateAndApplySessionTitle,
  isFirstAssistantResponse,
} from "../sessionTitle.js";
import { streamChatResponse } from "../stream/streamChatResponse.js";
import { startTUIChat } from "../ui/index.js";
import { gracefulExit } from "../util/exit.js";
import { formatAnthropicError, formatError } from "../util/formatError.js";
import { logger } from "../util/logger.js";
import { question } from "../util/prompt.js";
import { prependPrompt } from "../util/promptProcessor.js";

import type { ExtendedCommandOptions } from "./BaseCommandOptions.js";

/**
 * Processes and validates JSON output for headless mode
 * @param response - The raw response from the LLM
 * @returns Valid JSON string
 */
function processJsonOutput(response: string): string {
  const trimmedResponse = response.trim();

  try {
    // Try to parse the response as JSON to validate it
    JSON.parse(trimmedResponse);
    // If it parses successfully, return as-is
    return trimmedResponse;
  } catch {
    // If it's not valid JSON, wrap it in a JSON object
    return JSON.stringify({
      response: trimmedResponse,
      status: "success",
      note: "Response was not valid JSON, so it was wrapped in a JSON object",
    });
  }
}

/**
 * Strips <think></think> tags and excess whitespace from response
 * @param response - The raw response from the LLM
 * @returns Cleaned response
 */
function stripThinkTags(response: string): string {
  // Remove <think></think> tags and their content
  let cleaned = response.replace(/<think>[\s\S]*?<\/think>/g, "");

  // Remove excess whitespace: multiple consecutive newlines become single newlines
  cleaned = cleaned.replace(/\n\s*\n\s*\n/g, "\n\n");

  // Trim leading and trailing whitespace
  cleaned = cleaned.trim();

  return cleaned;
}

export interface ChatOptions extends ExtendedCommandOptions {
  headless?: boolean;
  /** パイプ入力を検出して TUI 用に TTY stdin を開く必要があるか */
  hasPipedInput?: boolean;
  resume?: boolean;
  fork?: string; // Fork from an existing session ID
  format?: "json"; // Output format for headless mode
  silent?: boolean; // Strip <think></think> tags and excess whitespace
}

export async function initializeChatHistory(
  options: ChatOptions,
): Promise<ChatHistoryItem[]> {
  let session: Session | null;

  // Fork from an existing session if --fork flag is used
  if (options.fork !== undefined && options.fork !== "") {
    const { loadSessionById, startNewSession } = await import("../session.js");
    const sessionToFork = loadSessionById(options.fork);
    if (sessionToFork) {
      logger.info(chalk.yellow("Forking from existing session..."));
      const newSession = startNewSession(sessionToFork.history);
      return newSession.history;
    }
    logger.error(chalk.red(`Session with ID "${options.fork}" not found.`));
    await gracefulExit(1);
  }

  // Load previous session if --resume flag is used
  if (options.resume === true) {
    session = loadSession();
    if (session) {
      logger.info(chalk.yellow("Resuming previous session..."));
      return session.history;
    }
    logger.info(chalk.yellow("No previous session found, starting fresh..."));
  }

  return [];
}

// Helper function to handle manual compaction
async function handleManualCompaction(
  chatHistory: ChatHistoryItem[],
  model: ModelConfig,
  llmApi: BaseLlmApi,
  isHeadless: boolean,
): Promise<void> {
  if (!isHeadless) {
    console.info(chalk.yellow("Compacting chat history..."));
  }

  try {
    const current = services.chatHistory.getHistory();
    const result = await compactChatHistory(current, model, llmApi);

    // 履歴は保持し、cutoff 項目の要約を記録する(gui と同じ方式)
    services.chatHistory.compact(result.history, result.compactionIndex);

    if (isHeadless) {
      safeStdout(
        `${JSON.stringify({
          status: "success",
          message: "Chat history compacted",
          historyLength: services.chatHistory.getHistory().length,
        })}\n`,
      );
    } else {
      console.info(chalk.green("Chat history compacted successfully."));
    }
  } catch (error) {
    const errorMsg = `Compaction error: ${formatError(error)}`;
    if (isHeadless) {
      safeStdout(`${JSON.stringify({ status: "error", message: errorMsg })}\n`);
    } else {
      console.error(chalk.red(errorMsg));
    }
  }
}

// Helper function to get streaming response
async function getStreamingResponse(
  model: ModelConfig,
  llmApi: BaseLlmApi,
): Promise<string> {
  const abortController = new AbortController();

  // 圧縮済みの履歴選択(cutoff 以降 + 復元された要約)は streamChatResponse 側で適用される
  return streamChatResponse(
    services.chatHistory.getHistory(),
    model,
    llmApi,
    abortController,
  );
}

// Helper function to process and output response in headless mode
function processAndOutputResponse(
  finalResponse: string,
  isHeadless: boolean,
  silent?: boolean,
  format?: "json",
): void {
  if (isHeadless && finalResponse.trim() !== "") {
    let processedResponse = finalResponse;

    // Strip think tags if --silent flag is enabled
    if (silent === true) {
      processedResponse = stripThinkTags(processedResponse);
    }

    // Process output based on format
    const outputResponse =
      format === "json"
        ? processJsonOutput(processedResponse)
        : processedResponse;

    safeStdout(`${outputResponse}\n`);
  }
}

// Helper function to handle auto-compaction for headless mode
async function handleAutoCompaction(
  chatHistory: ChatHistoryItem[],
  model: ModelConfig,
  llmApi: BaseLlmApi,
  isHeadless: boolean,
  format?: "json",
): Promise<void> {
  const { handleAutoCompaction: coreAutoCompaction } =
    await import("../stream/streamChatResponse.autoCompaction.js");

  // Custom callbacks for headless mode console output
  const callbacks = {
    onSystemMessage: (message: string) => {
      if (message.includes("✓")) {
        if (!isHeadless) {
          console.info(chalk.green(message));
        } else if (format === "json") {
          // Omit history length here; service updates occur after compaction completes
          safeStdout(
            `${JSON.stringify({
              status: "success",
              message: "Auto-compacted successfully",
            })}\n`,
          );
        }
      } else if (message.includes("Warning:")) {
        if (!isHeadless) {
          console.error(chalk.red(message));
          console.info(chalk.yellow("Continuing without compaction..."));
        } else if (format === "json") {
          safeStdout(
            `${JSON.stringify({
              status: "warning",
              message: "Auto-compaction failed, continuing without compaction",
            })}\n`,
          );
        }
      }
    },
  };

  const result = await coreAutoCompaction(
    services.chatHistory.getHistory(),
    model,
    llmApi,
    {
      isHeadless,
      format,
      callbacks,
    },
  );

  // Update service-driven history
  services.chatHistory.setHistory(result.chatHistory);
}

/**
 * Helper to generate and update session title after first assistant response.
 * 競合・重複・無効化設定の扱いは sessionTitle 側に集約している。
 * テストから呼べるよう export する。
 */
export async function handleTitleGeneration(
  assistantResponse: string,
  llmApi: BaseLlmApi,
  model: ModelConfig,
  history: ChatHistoryItem[] = services.chatHistory.getHistory(),
): Promise<void> {
  await generateAndApplySessionTitle({
    history,
    assistantResponse,
    llmApi,
    model,
  });
}

interface ProcessMessageOptions {
  userInput: string;
  chatHistory: ChatHistoryItem[];
  model: ModelConfig;
  llmApi: BaseLlmApi;
  isHeadless: boolean;
  format?: "json";
  silent?: boolean;
  firstAssistantResponse?: boolean;
}

async function processMessage(options: ProcessMessageOptions): Promise<void> {
  const {
    userInput,
    chatHistory,
    model,
    llmApi,
    isHeadless,
    format,
    silent,
    firstAssistantResponse = false,
  } = options;
  // Check for slash commands in headless mode
  if (userInput.trim() === "/compact") {
    await handleManualCompaction(chatHistory, model, llmApi, isHeadless);
    return;
  }

  // Check if auto-compacting is needed BEFORE adding user message
  // The handleAutoCompaction function decides whether compaction is actually needed
  await handleAutoCompaction(chatHistory, model, llmApi, isHeadless, format);

  const promptHook = await fireUserPromptSubmit(getCliHookContext(), userInput);
  if (promptHook.blocked) {
    console.info(
      `フックによりブロックされました: ${promptHook.blockReason ?? "理由なし"}`,
    );
    return;
  }

  // Add user message to history AFTER potential compaction
  services.chatHistory.addUserMessage(userInput);
  if (
    promptHook.additionalContext !== undefined &&
    promptHook.additionalContext !== ""
  ) {
    services.chatHistory.addUserMessage(promptHook.additionalContext);
  }

  // Get AI response with potential tool usage
  if (!isHeadless) {
    console.info(`\n${chalk.bold.blue("Assistant:")}`);
  }

  try {
    // Get AI response with potential tool usage
    const finalResponse = await getStreamingResponse(model, llmApi);

    // Generate session title after first assistant response
    if (firstAssistantResponse && finalResponse.trim() !== "") {
      await handleTitleGeneration(finalResponse, llmApi, model);
    }

    // Process and output response in headless mode
    processAndOutputResponse(finalResponse, isHeadless, silent, format);

    // Save session after each successful response
    updateSessionHistory(services.chatHistory.getHistory());
  } catch (e: any) {
    const error = e instanceof Error ? e : new Error(String(e));

    // In headless mode, don't output JSON here - let error bubble up to main handler
    if (!isHeadless) {
      // Non-headless mode: use colored console output
      if (model.provider === "anthropic") {
        logger.error(`\n${chalk.red(`Error: ${formatAnthropicError(error)}`)}`);
      } else {
        logger.error(`\n${chalk.red(`Error: ${formatError(error)}`)}`);
      }

      logger.info(
        chalk.dim(
          `Chat history:\n${JSON.stringify(
            services.chatHistory.getHistory(),
            null,
            2,
          )}`,
        ),
      );
    }

    // In headless mode, re-throw the error to bubble up to main error handler
    if (isHeadless) {
      throw error;
    }
  }
}

async function runHeadlessMode(
  prompt: string | undefined,
  options: ChatOptions,
): Promise<void> {
  // Initialize services for headless mode
  const { permissionOverrides } = processCommandFlags(options);

  await initializeServices({
    options,
    headless: true,
    toolPermissionOverrides: permissionOverrides,
  });

  // Get required services from the service container
  const modelState = await serviceContainer.get<ModelServiceState>(
    SERVICE_NAMES.MODEL,
  );
  const { llmApi, model } = modelState;

  if (!model) {
    throw new Error("No models were found.");
  }

  if (!llmApi) {
    throw new Error("No LLM API instance found.");
  }

  // Initialize service-driven history (resume if requested)
  const chatHistory = await initializeChatHistory(options);
  if (
    options.resume === true ||
    (options.fork !== undefined && options.fork !== "")
  ) {
    services.chatHistory.setHistory(chatHistory);
  }

  // Handle additional prompts from --prompt flags
  const { processAndCombinePrompts } =
    await import("../util/promptProcessor.js");
  const agentFileState = await serviceContainer.get<AgentFileServiceState>(
    SERVICE_NAMES.AGENT_FILE,
  );

  const initialPrompt = prependPrompt(agentFileState.agentFile?.prompt, prompt);
  const initialUserInput = await processAndCombinePrompts(
    options.prompt,
    initialPrompt,
  );

  // Critical validation: Ensure we have actual prompt text in headless mode
  // This prevents the CLI from hanging in TTY-less environments when question() is called
  // We check AFTER processing all prompts (including agent files) to ensure we have real content
  // EXCEPTION: Allow empty prompts when resuming/forking since they may just want to view history
  if (initialUserInput == null || initialUserInput.trim() === "") {
    // If resuming or forking, allow empty prompt - just exit successfully after showing history
    if (
      options.resume === true ||
      (options.fork !== undefined && options.fork !== "")
    ) {
      // For resume/fork with no new input, we've already loaded the history above
      // Just exit successfully (the history was already loaded into chatHistory)
      await gracefulExit(0);
      return;
    }

    throw new Error(
      'Headless mode requires a prompt. Use: cn -p "your prompt"\n' +
        'Or pipe input: echo "prompt" | cn -p\n' +
        "Or use agent files: cn -p --agent my-org/my-agent\n" +
        "Note: Agent files must contain a prompt field.",
    );
  }

  let isFirstMessage = true;
  for (;;) {
    // When in headless mode, don't ask for user input
    if (!isFirstMessage && initialUserInput && options.headless === true) {
      break;
    }

    // Get user input
    const userInput =
      isFirstMessage && initialUserInput
        ? initialUserInput
        : await question(`\n${chalk.bold.green("You:")} `);

    // タイトル生成の判定は isFirstMessage を落とす前に掴む
    // （落とした後だと常に false になり生成されなかった）
    const firstAssistantResponse = isFirstAssistantResponse(
      isFirstMessage,
      options.resume,
    );
    isFirstMessage = false;

    await processMessage({
      userInput,
      chatHistory,
      model,
      llmApi,
      isHeadless: true,
      format: options.format,
      silent: options.silent,
      firstAssistantResponse, // Only generate title for new conversations
    });
  }

  // exit after headless mode completes
  await gracefulExit(0);
}

export async function chat(prompt?: string, options: ChatOptions = {}) {
  // Configure logger based on headless mode
  configureLogger(options.headless ?? false);

  // Configure headless-aware logging system
  logging.configureLogger({ headless: options.headless ?? false });

  try {
    // Critical routing: Explicit separation of headless and interactive modes
    if (options.headless === true) {
      // Headless path - no Ink, no TUI, works in TTY-less environments
      logger.debug("Running in headless mode (TTY-less compatible)");
      await runHeadlessMode(prompt, options);
      return;
    }

    // Interactive path - requires TTY for Ink rendering
    // If not in headless mode, use unified initialization with TUI
    // Process flags for TUI mode
    const { permissionOverrides } = processCommandFlags(options);
    // Initialize services with onboarding handled internally
    await initializeServices({
      options,
      headless: false,
      toolPermissionOverrides: permissionOverrides,
    });

    const agentFileState = await serviceContainer.get<AgentFileServiceState>(
      SERVICE_NAMES.AGENT_FILE,
    );

    const initialPrompt = prependPrompt(
      agentFileState.agentFile?.prompt,
      prompt,
    );

    // Start TUI with skipOnboarding since we already handled it
    const tuiOptions: Parameters<typeof startTUIChat>[0] = {
      initialPrompt,
      resume: options.resume,
      fork: options.fork,
      config: options.config,
      org: options.org,
      rule: options.rule,
      prompt: options.prompt,
      toolPermissionOverrides: permissionOverrides,
      skipOnboarding: true,
    };

    // If we detected piped input, create a custom stdin for TUI
    if (options.hasPipedInput === true) {
      const fs = await import("fs");
      const { ReadStream } = await import("tty");
      const ttyFd = fs.openSync("/dev/tty", "r");
      const customStdin = new ReadStream(ttyFd);
      tuiOptions.customStdin = customStdin;
      logger.debug("Created custom TTY stdin for TUI mode");
    }

    await startTUIChat(tuiOptions);
    return;
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));

    // In headless mode, output error as JSON to stdout
    if (options.headless === true) {
      const errorOutput = {
        status: "error",
        message: err.message || String(err),
      };
      safeStderr(`${JSON.stringify(errorOutput)}\n`);
    } else {
      // Use headless-aware error logging for non-headless mode
      logging.error(chalk.red(`Fatal error: ${formatError(err)}`));
    }

    await gracefulExit(1);
  }
}
