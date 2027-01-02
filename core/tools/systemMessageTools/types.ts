// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { Tool, ToolCallDelta, ToolCallState } from "../..";
import { generateOpenAIToolCallId } from "./systemToolUtils";

export interface SystemMessageToolsFramework {
  acceptedToolCallStarts: [string, string][];

  toolCallStateToSystemToolCall(state: ToolCallState): string;

  handleToolCallBuffer(
    chunk: string,
    state: ToolCallParseState,
  ): ToolCallDelta | undefined;

  toolToSystemToolDefinition: (tool: Tool) => string;

  systemMessagePrefix: string;

  systemMessageSuffix: string;

  exampleDynamicToolDefinition: string;

  exampleDynamicToolCall: string;

  createSystemMessageExampleCall(
    toolName: string,
    prefix: string,
    exampleArgs?: [string, string | number][],
  ): string;
}

export interface ToolCallParseState {
  toolCallId: string;
  isWithinArgStart: boolean;
  currentArgName: string | undefined;
  currentArgChunks: string[];
  processedArgNames: Set<string>;
  currentLineIndex: number;
  // 行番号で引くため未初期化の行は undefined になる
  lineChunks: (string[] | undefined)[];
  done: boolean;
}

export const getInitialToolCallParseState = (): ToolCallParseState => ({
  toolCallId: generateOpenAIToolCallId(),
  isWithinArgStart: false,
  currentArgName: undefined,
  currentArgChunks: [],
  currentLineIndex: 0,
  processedArgNames: new Set(),
  lineChunks: [],
  done: false,
});
