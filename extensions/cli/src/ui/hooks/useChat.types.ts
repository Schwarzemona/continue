// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { AssistantUnrolled, ModelConfig } from "@continuedev/config-yaml";
import type { BaseLlmApi } from "@continuedev/openai-adapters";
import type { Session } from "core/index.js";

import type { QuestionRequestedEvent } from "../../services/QuizService.js";
import type { ToolCallPreview } from "../../tools/types.js";

export interface UseChatProps {
  assistant?: AssistantUnrolled;
  model?: ModelConfig;
  llmApi?: BaseLlmApi;
  initialPrompt?: string;
  initialSession?: Session;
  isServeMode?: boolean;
  onStreamStart?: (controller: AbortController) => void;
  onStreamEnd?: (controller: AbortController) => void;
  resume?: boolean;
  fork?: string;
  additionalRules?: string[];
  additionalPrompts?: string[];
  onShowConfigSelector: () => void;
  onShowMCPSelector: () => void;
  onShowModelSelector?: () => void;
  onShowSessionSelector?: () => void;
  onShowJobsSelector?: () => void;
  onShowExportSelector?: () => void;
  onReload?: () => Promise<void>;
  onClear?: () => void;
  onRefreshStatic?: () => void;
  // Remote mode props
  isRemoteMode?: boolean;
  remoteUrl?: string;
  onShowDiff?: (diffContent: string) => void;
  onShowStatusMessage?: (message: string) => void;
}

export interface AttachedFile {
  path: string;
  content: string;
}

export interface ActivePermissionRequest {
  toolName: string;
  toolArgs: unknown;
  requestId: string;
  toolCallPreview?: ToolCallPreview[];
  hasDynamicEvaluation?: boolean;
}

export type ActiveQuizQuestion = QuestionRequestedEvent;

export interface RemoteServerState {
  session: Session;
  isProcessing: boolean;
  messageQueueLength: number;
  pendingPermission?: {
    toolName: string;
    toolArgs: unknown;
    requestId: string;
    toolCallPreview?: unknown[];
  };
}

export interface SlashCommandResult {
  output?: string;
  exit?: boolean;
  newInput?: string;
  clear?: boolean;
  openConfigSelector?: boolean;
  openModelSelector?: boolean;
  openMcpSelector?: boolean;
  openSessionSelector?: boolean;
  openJobsSelector?: boolean;
  openExportSelector?: boolean;
  compact?: boolean;
  diffContent?: string;
}
