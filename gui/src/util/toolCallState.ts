// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ToolCallDelta, ToolCallState } from "core";
import { BuiltInToolNames } from "core/tools/builtIn";
import { incrementalParseJson } from "core/util/incrementalParseJson";

// Merge streamed tool calls
// See example of data coming in here:
// https://platform.openai.com/docs/guides/function-calling?api-mode=chat#streaming
export function addToolCallDeltaToState(
  toolCallDelta: ToolCallDelta,
  currentState: ToolCallState | undefined,
): ToolCallState {
  const currentCall = currentState?.toolCall;

  // If we have a current state and the delta has a different ID, ignore the delta
  if (
    currentState &&
    toolCallDelta.id !== undefined &&
    toolCallDelta.id !== "" &&
    currentCall?.id !== toolCallDelta.id
  ) {
    return currentState;
  }

  // These will/should not be partially streamed
  const callType = toolCallDelta.type ?? "function";
  const callId =
    currentCall?.id !== undefined && currentCall.id !== ""
      ? currentCall.id
      : toolCallDelta.id !== undefined && toolCallDelta.id !== ""
        ? toolCallDelta.id
        : "";

  // These may be streamed in chunks
  const currentName = currentCall?.function.name ?? "";
  const currentArgs = currentCall?.function.arguments ?? "";

  const nameDelta = toolCallDelta.function?.name ?? "";
  const argsDelta = toolCallDelta.function?.arguments ?? "";

  let mergedName = currentName;
  if (nameDelta.startsWith(currentName)) {
    // Case where model progresssively streams name but full name each time e.g. "readFi" -> "readFil" -> "readFile"
    mergedName = nameDelta;
  } else if (!currentName.startsWith(nameDelta)) {
    mergedName = currentName + nameDelta;
  }

  // Similar logic for args, with an extra JSON check
  let mergedArgs = currentArgs;
  try {
    // If args is JSON parseable, it is complete, don't add to it
    JSON.parse(currentArgs);
  } catch (_e) {
    // Model streams in args in parts e.g. "{"file": "file1"" -> ", "line": 1}"
    mergedArgs = currentArgs + argsDelta;

    // Note, removed case where model progresssively streams args but full args each time e.g. "{"file": "file1"}" -> "{"file": "file1", "line": 1}"
    // Because no apis do this and difficult to detect reliably
  }

  const [_, parsedArgs] = incrementalParseJson(mergedArgs || "{}");

  return {
    status: "generating",
    toolCall: {
      id: callId,
      type: callType,
      function: {
        name: mergedName,
        arguments: mergedArgs,
      },
    },
    toolCallId: callId,
    parsedArgs,
  };
}

/**
 * 既存の tool call 配列へ、ストリームで届いた tool call delta 配列を適用する。
 * id 付き delta は id で既存の tool call に対応づけ、id なし delta は最新の
 * tool call へ追加する(OpenAI 形式のストリーミングの慣習に従う)。
 */
export function mergeToolCallDeltas(
  existingToolCalls: ToolCallDelta[],
  incomingDeltas: ToolCallDelta[],
): ToolCallDelta[] {
  const states: ToolCallState[] = existingToolCalls.map((toolCall) =>
    addToolCallDeltaToState(
      {
        id: toolCall.id,
        type: toolCall.type,
        function: {
          name: toolCall.function?.name,
          arguments: toolCall.function?.arguments,
        },
      },
      undefined,
    ),
  );

  for (const delta of incomingDeltas) {
    const existingIndex =
      delta.id !== undefined && delta.id !== ""
        ? states.findIndex((state) => state.toolCallId === delta.id)
        : states.length - 1;

    if (existingIndex >= 0) {
      states[existingIndex] = addToolCallDeltaToState(
        delta,
        states[existingIndex],
      );
    } else {
      states.push(addToolCallDeltaToState(delta, undefined));
    }
  }

  return states.map((state) => state.toolCall);
}

const editToolNames: string[] = [
  BuiltInToolNames.EditExistingFile,
  BuiltInToolNames.SingleFindAndReplace,
  BuiltInToolNames.MultiEdit,
];
export function isEditTool(toolName: string) {
  return editToolNames.includes(toolName);
}
