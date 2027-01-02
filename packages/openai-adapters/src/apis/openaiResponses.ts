// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { CompletionUsage } from "openai/resources/index.js";
import type {
  ChatCompletion,
  ChatCompletionChunk,
  ChatCompletionContentPart,
  ChatCompletionContentPartImage,
  ChatCompletionContentPartRefusal,
  ChatCompletionContentPartText,
  ChatCompletionCreateParams,
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from "openai/resources/index.js";
import type {
  Response,
  ResponseCreateParams,
  ResponseIncompleteEvent,
  ResponseInput,
  ResponseInputContent,
  ResponseInputFile,
  ResponseInputImage,
  ResponseInputText,
  ResponseOutputItem,
  ResponseOutputRefusal,
  ResponseOutputText,
  ResponseStreamEvent,
  ResponseUsage,
} from "openai/resources/responses/responses.js";

// 履歴・サーバー応答由来の値は型の上では必須でも欠けている形があり得るため、
// unknown で受けて必要なフィールドだけ検証する。
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringOrUndefined(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function convertTextPart(text: string): ResponseInputText {
  return {
    text,
    type: "input_text",
  };
}

function convertImagePart(
  image: ChatCompletionContentPartImage,
): ResponseInputImage {
  const converted: ResponseInputImage = {
    type: "input_image",
    image_url: image.image_url.url,
    detail: image.image_url.detail ?? "auto",
  };
  const imageUrl = image.image_url as typeof image.image_url & {
    file_id?: string;
  };
  if (imageUrl.file_id !== undefined && imageUrl.file_id !== "") {
    converted.file_id = imageUrl.file_id;
  }
  return converted;
}

function convertFilePart(
  part: ChatCompletionContentPart.File,
): ResponseInputFile {
  return {
    type: "input_file",
    file_id: stringOrUndefined(part.file.file_id),
    file_data: stringOrUndefined(part.file.file_data),
    filename: stringOrUndefined(part.file.filename),
    file_url: stringOrUndefined(
      (part.file as typeof part.file & { file_url?: string }).file_url,
    ),
  };
}

function convertMessageContentPart(
  part: ChatCompletionContentPart | ChatCompletionContentPartRefusal,
): ResponseInputContent | undefined {
  switch (part.type) {
    case "text":
      return convertTextPart(part.text);
    case "image_url":
      return convertImagePart(part);
    case "input_audio":
      // openai v7 removed `ResponseInputAudio` from `ResponseInputContent`, and
      // `ResponseInputMessageContentList` is `Array<ResponseInputContent>`, so an
      // audio block can no longer be forwarded inside a message.
      console.warn(
        "Responses API: skipping input_audio content part, which the Responses API does not accept",
      );
      return undefined;
    case "file":
      return convertFilePart(part);
    case "refusal":
      // Skip refusal parts - they're not input content
      return undefined;
    default:
      return undefined;
  }
}

function collectMessageContentParts(
  content: ChatCompletionMessageParam["content"],
): ResponseInputContent[] {
  if (typeof content === "string") {
    return [convertTextPart(content)];
  }
  if (!Array.isArray(content)) {
    return [];
  }

  const parts: ResponseInputContent[] = [];
  for (const part of content) {
    const converted = convertMessageContentPart(part);
    if (!converted) {
      continue;
    }
    parts.push(converted);
  }
  return parts;
}

type AssistantContentPart = ResponseOutputText | ResponseOutputRefusal;

function createOutputTextPart(
  text: string,
  source?: Partial<ResponseOutputText>,
): AssistantContentPart {
  const annotations =
    Array.isArray(source?.annotations) && source.annotations.length > 0
      ? source.annotations
      : [];
  const part: ResponseOutputText = {
    text,
    type: "output_text",
    annotations,
  };
  if (Array.isArray(source?.logprobs) && source.logprobs.length > 0) {
    part.logprobs = source.logprobs;
  }
  return part;
}

function createRefusalPart(refusal: string): AssistantContentPart {
  return {
    refusal,
    type: "refusal",
  };
}

function collectAssistantContentParts(
  content: ChatCompletionMessageParam["content"],
  refusal?: string | null,
): AssistantContentPart[] {
  const parts: AssistantContentPart[] = [];

  if (typeof content === "string") {
    if (content.trim().length > 0) {
      parts.push(createOutputTextPart(content));
    }
  } else if (Array.isArray(content)) {
    for (const rawPart of content) {
      // Content array should be ChatCompletionContentPartText | ChatCompletionContentPartRefusal
      // but we handle "output_text" type which may come from Response API conversions
      const partField: unknown = rawPart;
      if (!isRecord(partField)) {
        continue;
      }
      const part = partField as unknown as
        | ChatCompletionContentPartText
        | ChatCompletionContentPartRefusal
        | { type: "output_text"; text: string };

      switch (part.type) {
        case "text": {
          if (typeof part.text === "string" && part.text.trim().length > 0) {
            parts.push(createOutputTextPart(part.text));
          }
          break;
        }
        case "output_text": {
          if (typeof part.text === "string" && part.text.trim().length > 0) {
            parts.push(createOutputTextPart(part.text));
          }
          break;
        }
        case "refusal": {
          if (
            typeof part.refusal === "string" &&
            part.refusal.trim().length > 0
          ) {
            parts.push(createRefusalPart(part.refusal));
          }
          break;
        }
        default:
          // 未知のパート種別は読み飛ばす。
          break;
      }
    }
  }

  if (typeof refusal === "string" && refusal.trim().length > 0) {
    parts.push(createRefusalPart(refusal));
  }

  return parts;
}

function extractToolResultContent(
  content: ChatCompletionMessageParam["content"],
): string {
  if (typeof content === "string") {
    return content;
  }
  if (!Array.isArray(content)) {
    return "";
  }

  return content
    .map((part) => {
      if (part.type === "text") {
        return part.text;
      }
      return "";
    })
    .join("");
}

function convertTools(
  tools?: ChatCompletionTool[] | null,
  legacyFunctions?: ChatCompletionCreateParams["functions"],
): ResponseCreateParams["tools"] | undefined {
  if (tools !== undefined && tools !== null && tools.length > 0) {
    return tools.map((tool) => {
      if (tool.type === "function") {
        return {
          type: "function" as const,
          name: tool.function.name,
          description: tool.function.description ?? null,
          parameters: tool.function.parameters ?? null,
          strict:
            tool.function.strict !== undefined ? tool.function.strict : null,
        };
      }
      return tool as unknown as NonNullable<
        ResponseCreateParams["tools"]
      >[number];
    });
  }

  if (legacyFunctions?.length !== undefined && legacyFunctions.length > 0) {
    return legacyFunctions.map((fn) => ({
      type: "function" as const,
      name: fn.name,
      description: fn.description ?? null,
      parameters: fn.parameters ?? null,
      strict: null,
    }));
  }

  return undefined;
}

function resolveToolChoice(
  params: ChatCompletionCreateParams,
): ResponseCreateParams["tool_choice"] | undefined {
  const toolChoiceField: unknown = params.tool_choice;
  if (
    toolChoiceField !== undefined &&
    toolChoiceField !== null &&
    toolChoiceField !== ""
  ) {
    return params.tool_choice as ResponseCreateParams["tool_choice"];
  }
  const functionCallField: unknown = params.function_call;
  if (functionCallField === "none" || functionCallField === "auto") {
    return functionCallField;
  }
  if (
    isRecord(functionCallField) &&
    typeof functionCallField.name === "string" &&
    functionCallField.name !== ""
  ) {
    return {
      type: "function",
      name: functionCallField.name,
    };
  }
  return undefined;
}

export function toResponsesInput(
  messages: ChatCompletionMessageParam[],
): ResponseInput {
  const inputItems: ResponseInput = [];
  let assistantMessageCounter = 0;

  for (const message of messages) {
    if (message.role === "tool") {
      if (!message.tool_call_id) {
        continue;
      }
      const rawContent = extractToolResultContent(message.content);
      inputItems.push({
        type: "function_call_output",
        call_id: message.tool_call_id,
        output: rawContent,
      });
      continue;
    }

    if (message.role === "system" || message.role === "developer") {
      const contentParts = collectMessageContentParts(message.content);
      if (contentParts.length === 0) {
        continue;
      }
      inputItems.push({
        type: "message",
        role: "developer",
        content: contentParts,
      });
      continue;
    }

    if (message.role === "user") {
      const contentParts = collectMessageContentParts(message.content);
      if (contentParts.length === 0) {
        continue;
      }
      inputItems.push({
        type: "message",
        role: "user",
        content: contentParts,
      });
      continue;
    }

    if (message.role === "assistant") {
      const assistantMessage = message;
      const assistantContentParts = collectAssistantContentParts(
        assistantMessage.content,
        assistantMessage.refusal ?? null,
      );
      if (assistantContentParts.length > 0) {
        const providedId = (message as typeof message & { id?: unknown }).id;
        const assistantId =
          typeof providedId === "string" && providedId.startsWith("msg_")
            ? providedId
            : `msg_${(assistantMessageCounter++).toString().padStart(4, "0")}`;
        inputItems.push({
          type: "message",
          role: "assistant",
          content: assistantContentParts,
          id: assistantId,
          status: "completed",
        });
      }
      if (
        assistantMessage.tool_calls?.length !== undefined &&
        assistantMessage.tool_calls.length > 0
      ) {
        assistantMessage.tool_calls.forEach((toolCall, index) => {
          if (toolCall.type === "function") {
            const callId =
              stringOrUndefined(toolCall.id) ?? `tool_call_${index}`;
            const functionCall: {
              type: "function_call";
              call_id: string;
              name: string;
              arguments: string;
              id?: string;
            } = {
              type: "function_call",
              call_id: callId,
              name: stringOrUndefined(toolCall.function.name) ?? "",
              arguments: stringOrUndefined(toolCall.function.arguments) ?? "{}",
            };
            if (
              typeof toolCall.id === "string" &&
              toolCall.id.startsWith("fc_")
            ) {
              functionCall.id = toolCall.id;
            }
            inputItems.push(functionCall);
          }
        });
      }
      continue;
    }
  }

  return inputItems;
}

export function toResponsesParams(
  params: ChatCompletionCreateParams,
): ResponseCreateParams {
  const input = toResponsesInput(params.messages);

  const responsesParams: ResponseCreateParams = {
    model: params.model,
    input,
    // params は非ストリーミング形もあり得るため、stream の真偽をそのまま使う。
    stream: Boolean((params as { stream?: unknown }).stream),
    tool_choice: resolveToolChoice(params),
    tools: convertTools(params.tools, params.functions),
  };

  if (params.temperature !== undefined && params.temperature !== null) {
    responsesParams.temperature = params.temperature;
  }
  if (params.top_p !== undefined && params.top_p !== null) {
    responsesParams.top_p = params.top_p;
  }
  if (params.metadata !== undefined) {
    responsesParams.metadata = params.metadata;
  }
  if (params.prompt_cache_key !== undefined) {
    responsesParams.prompt_cache_key = params.prompt_cache_key;
  }
  const maxOutputTokens =
    params.max_completion_tokens ?? params.max_tokens ?? null;
  if (maxOutputTokens !== null) {
    responsesParams.max_output_tokens = maxOutputTokens;
  }
  if (params.parallel_tool_calls !== undefined) {
    responsesParams.parallel_tool_calls = params.parallel_tool_calls;
  } else if (params.tools?.length !== undefined && params.tools.length > 0) {
    responsesParams.parallel_tool_calls = false;
  }
  if (params.reasoning_effort) {
    responsesParams.reasoning = {
      effort: params.reasoning_effort,
    };
  }

  // Remove undefined properties to avoid overriding server defaults
  Object.keys(responsesParams).forEach((key) => {
    const typedKey = key as keyof ResponseCreateParams;
    if (responsesParams[typedKey] === undefined) {
      delete responsesParams[typedKey];
    }
  });

  return responsesParams;
}

function mapUsage(usage?: ResponseUsage | null): CompletionUsage | undefined {
  if (!usage) {
    return undefined;
  }

  const mapped: CompletionUsage = {
    completion_tokens: usage.output_tokens,
    prompt_tokens: usage.input_tokens,
    total_tokens: usage.total_tokens,
  };

  return mapped;
}

interface ToolCallState {
  id: string;
  callId: string;
  index: number;
  name?: string;
  arguments: string;
}

interface MessageState {
  content: string;
  refusal: string | null;
}

export interface ResponsesStreamState {
  context: {
    id?: string;
    model: string;
    created?: number;
    pendingFinish?: ChatCompletionChunk.Choice["finish_reason"];
  };
  messages: Map<string, MessageState>;
  toolCalls: Map<string, ToolCallState>;
  indexToToolCallId: Map<number, string>;
}

export function createResponsesStreamState(context: {
  model: string;
  responseId?: string;
  created?: number;
}): ResponsesStreamState {
  return {
    context: {
      id: context.responseId,
      model: context.model,
      created: context.created,
      pendingFinish: null,
    },
    messages: new Map(),
    toolCalls: new Map(),
    indexToToolCallId: new Map(),
  };
}

type ReasoningDelta = Partial<ChatCompletionChunk["choices"][0]["delta"]> & {
  reasoning: { content: { type: string; text: string }[] };
};

function buildChunk(
  state: ResponsesStreamState,
  delta: Partial<ChatCompletionChunk["choices"][0]["delta"]> = {},
  finishReason: ChatCompletionChunk.Choice["finish_reason"] = null,
  usage?: CompletionUsage,
  options?: { includeChoices?: boolean },
): ChatCompletionChunk {
  const includeChoices = options?.includeChoices ?? true;
  const created = state.context.created ?? Math.floor(Date.now() / 1000);
  const id = state.context.id ?? "";

  const chunk: ChatCompletionChunk = {
    id,
    object: "chat.completion.chunk",
    created,
    model: state.context.model,
    choices: includeChoices
      ? [
          {
            index: 0,
            delta,
            finish_reason: finishReason,
            logprobs: null,
          },
        ]
      : [],
  };

  if (usage) {
    chunk.usage = usage;
  }

  return chunk;
}

function mapIncompleteReason(
  event: ResponseIncompleteEvent,
): ChatCompletionChunk.Choice["finish_reason"] {
  const reason = event.response.incomplete_details?.reason;
  if (reason === "max_output_tokens") {
    return "length";
  }
  if (reason === "content_filter") {
    return "content_filter";
  }
  return "stop";
}

function upsertToolCallState(
  state: ResponsesStreamState,
  item: Extract<ResponseOutputItem, { type: "function_call" }>,
  outputIndex: number,
): ToolCallState {
  const callId =
    stringOrUndefined(item.call_id) ??
    item.id ??
    `tool_call_${state.toolCalls.size}`;
  const toolState: ToolCallState = {
    id: item.id ?? callId,
    callId,
    index: outputIndex,
    name: stringOrUndefined(item.name),
    arguments: stringOrUndefined(item.arguments) ?? "",
  };
  state.toolCalls.set(item.id ?? callId, toolState);
  state.indexToToolCallId.set(outputIndex, callId);
  return toolState;
}

function getToolCallState(
  state: ResponsesStreamState,
  itemId: string,
  outputIndex: number,
): ToolCallState | undefined {
  const existing = state.toolCalls.get(itemId);
  if (existing) {
    return existing;
  }
  const byIndex = state.indexToToolCallId.get(outputIndex);
  if (byIndex === undefined || byIndex === "") {
    return undefined;
  }
  return state.toolCalls.get(byIndex);
}

// Responses ストリームイベント全種を switch で列挙しており complexity 74。
// 網羅列挙自体が目的のため、閾値超過を明示して許容する。
// eslint-disable-next-line complexity
export function fromResponsesChunk(
  state: ResponsesStreamState,
  event: ResponseStreamEvent,
): ChatCompletionChunk | undefined {
  switch (event.type) {
    case "response.created": {
      state.context.id = event.response.id;
      state.context.created = event.response.created_at;
      const createdModel = stringOrUndefined(event.response.model);
      if (createdModel !== undefined && createdModel !== "") {
        state.context.model = createdModel;
      }
      return undefined;
    }
    case "response.output_item.added": {
      const item = event.item;
      if (item.type === "message") {
        state.messages.set(item.id, { content: "", refusal: null });
      } else if (item.type === "function_call") {
        upsertToolCallState(state, item, event.output_index);
      }
      return undefined;
    }
    case "response.output_text.delta": {
      const messageState = state.messages.get(event.item_id);
      if (messageState) {
        messageState.content += event.delta;
      }
      return buildChunk(state, { content: event.delta });
    }
    case "response.reasoning_text.delta": {
      return buildChunk(state, {
        reasoning: {
          content: [
            {
              type: "reasoning_text",
              text: event.delta,
            },
          ],
        },
      } as ReasoningDelta);
    }
    case "response.reasoning_summary_text.delta": {
      const summaryEvent = event;
      return buildChunk(state, {
        reasoning: {
          content: [
            {
              type: "reasoning_text",
              text: summaryEvent.delta,
            },
          ],
        },
      } as ReasoningDelta);
    }
    case "response.refusal.delta": {
      const messageState = state.messages.get(event.item_id);
      if (messageState) {
        messageState.refusal = (messageState.refusal ?? "") + event.delta;
      }
      return buildChunk(state, { refusal: event.delta });
    }
    case "response.function_call_arguments.delta": {
      const callState = getToolCallState(
        state,
        event.item_id,
        event.output_index,
      );
      if (!callState) {
        return undefined;
      }
      callState.arguments += event.delta;
      return buildChunk(state, {
        tool_calls: [
          {
            index: callState.index,
            id: callState.callId,
            type: "function",
            function: {
              name: callState.name,
              arguments: event.delta,
            },
          },
        ],
      });
    }
    case "response.function_call_arguments.done": {
      const doneEvent = event;
      const callState = getToolCallState(
        state,
        doneEvent.item_id,
        doneEvent.output_index,
      );
      if (callState) {
        callState.arguments = doneEvent.arguments;
      }
      return undefined;
    }
    case "response.output_item.done": {
      if (event.item.type === "function_call") {
        return buildChunk(state, {}, "tool_calls");
      }
      if (event.item.type === "message") {
        return buildChunk(state, {}, state.context.pendingFinish ?? "stop");
      }
      return undefined;
    }
    case "response.completed": {
      state.context.id = event.response.id;
      state.context.created = event.response.created_at;
      const completedModel = stringOrUndefined(event.response.model);
      if (completedModel !== undefined) {
        state.context.model = completedModel;
      }
      const usage = mapUsage(event.response.usage);
      if (usage) {
        return buildChunk(state, {}, null, usage, {
          includeChoices: false,
        });
      }
      return undefined;
    }
    case "response.incomplete": {
      const reason = mapIncompleteReason(event);
      state.context.pendingFinish = reason;
      const usage = mapUsage(event.response.usage);
      if (usage) {
        return buildChunk(state, {}, null, usage, {
          includeChoices: false,
        });
      }
      return buildChunk(state, {}, reason);
    }
    case "response.failed":
    case "error": {
      state.context.pendingFinish = "content_filter";
      return undefined;
    }
    // 対応するチャンクを出さないイベントは読み飛ばす。
    // SDK に新しいイベントが増えたらここで気づけるよう、明示的に列挙する
    case "response.audio.delta":
    case "response.audio.done":
    case "response.audio.transcript.delta":
    case "response.audio.transcript.done":
    case "response.code_interpreter_call_code.delta":
    case "response.code_interpreter_call_code.done":
    case "response.code_interpreter_call.completed":
    case "response.code_interpreter_call.in_progress":
    case "response.code_interpreter_call.interpreting":
    case "response.compaction.compacting":
    case "response.content_part.added":
    case "response.content_part.done":
    case "response.custom_tool_call_input.delta":
    case "response.custom_tool_call_input.done":
    case "response.file_search_call.completed":
    case "response.file_search_call.in_progress":
    case "response.file_search_call.searching":
    case "response.image_generation_call.completed":
    case "response.image_generation_call.generating":
    case "response.image_generation_call.in_progress":
    case "response.image_generation_call.partial_image":
    case "response.in_progress":
    case "response.mcp_call_arguments.delta":
    case "response.mcp_call_arguments.done":
    case "response.mcp_call.completed":
    case "response.mcp_call.failed":
    case "response.mcp_call.in_progress":
    case "response.mcp_list_tools.completed":
    case "response.mcp_list_tools.failed":
    case "response.mcp_list_tools.in_progress":
    case "response.output_text.annotation.added":
    case "response.output_text.done":
    case "response.queued":
    case "response.reasoning_summary_part.added":
    case "response.reasoning_summary_part.done":
    case "response.reasoning_summary_text.done":
    case "response.reasoning_text.done":
    case "response.refusal.done":
    case "response.shell_call_command.added":
    case "response.shell_call_command.delta":
    case "response.shell_call_command.done":
    case "response.shell_call_output_content.delta":
    case "response.shell_call_output_content.done":
    case "response.web_search_call.completed":
    case "response.web_search_call.in_progress":
    case "response.web_search_call.searching":
    default:
      return undefined;
  }
}

export function responseToChatCompletion(response: Response): ChatCompletion {
  const usage = mapUsage(response.usage);
  let finishReason: ChatCompletionChunk.Choice["finish_reason"] = "stop";
  if (response.incomplete_details?.reason === "max_output_tokens") {
    finishReason = "length";
  } else if (response.incomplete_details?.reason === "content_filter") {
    finishReason = "content_filter";
  }

  const messageContent: string[] = [];
  let refusal: string | null = null;
  const toolCalls: ChatCompletion["choices"][0]["message"]["tool_calls"] = [];

  response.output.forEach((item) => {
    if (item.type === "message") {
      item.content.forEach((contentPart) => {
        switch (contentPart.type) {
          case "output_text":
            messageContent.push(contentPart.text);
            break;
          case "refusal":
            refusal = (refusal ?? "") + contentPart.refusal;
            break;
          default:
            // 未知のパート種別は読み飛ばす。
            break;
        }
      });
    } else if (item.type === "function_call") {
      toolCalls.push({
        id: stringOrUndefined(item.call_id) ?? item.id ?? "",
        type: "function",
        function: {
          name: item.name,
          arguments: item.arguments,
        },
      });
    }
  });

  if (toolCalls.length > 0) {
    finishReason = "tool_calls";
  }

  const message = {
    role: "assistant" as const,
    content: messageContent.length ? messageContent.join("") : null,
    refusal,
    tool_calls: toolCalls.length ? toolCalls : undefined,
  };

  const chatCompletion: ChatCompletion = {
    id: response.id,
    object: "chat.completion",
    created: response.created_at,
    model: response.model,
    choices: [
      {
        index: 0,
        message,
        finish_reason: finishReason,
        logprobs: null,
      },
    ],
  };

  if (usage) {
    chatCompletion.usage = usage;
  }

  return chatCompletion;
}
