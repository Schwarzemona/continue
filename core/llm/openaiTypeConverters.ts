// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { FimCreateParamsStreaming } from "@continuedev/openai-adapters/dist/apis/base";
import type {
  ChatCompletion,
  ChatCompletionAssistantMessageParam,
  ChatCompletionChunk,
  ChatCompletionCreateParams,
  ChatCompletionMessage,
  ChatCompletionMessageFunctionToolCall,
  ChatCompletionMessageParam,
  CompletionCreateParams,
} from "openai/resources/index";
import type {
  EasyInputMessage,
  Response as OpenAIResponse,
  ResponseFunctionToolCall,
  ResponseInput,
  ResponseInputItem,
  ResponseInputMessageContentList,
  ResponseOutputItemAddedEvent,
  ResponseOutputItemDoneEvent,
  ResponseOutputMessage,
  ResponseOutputText,
  ResponseReasoningItem,
  ResponseReasoningSummaryTextDeltaEvent,
  ResponseReasoningSummaryTextDoneEvent,
  ResponseReasoningTextDeltaEvent,
  ResponseReasoningTextDoneEvent,
  ResponseStreamEvent,
  ResponseTextDeltaEvent,
} from "openai/resources/responses/responses.mjs";

import type {
  AssistantChatMessage,
  ChatMessage,
  CompletionOptions,
  MessageContent,
  MessagePart,
  TextMessagePart,
  ThinkingChatMessage,
  ToolCallDelta,
} from "..";
import { stripImages } from "../util/messageContent";

/** Provider-specific reasoning metadata item (OpenAI/Anthropic variants). */
export interface ReasoningDetailItem {
  type?: string;
  text?: string;
  signature?: string;
  summary?: string;
  id?: string;
  encrypted_content?: string;
  [key: string]: string | undefined;
}

/** SDK stream event types that carry `item_id` at runtime but not in the SDK type. */
type WithItemId<T> = T & { item_id?: string };

/**
 * SDK 型では必須のネストした文字列フィールドを、API 応答で欠けていても
 * 落ちないよう unknown 経由で取り出す。文字列でなければ undefined。
 */
/** 最初の undefined でも空文字でもない文字列を返す（truthiness の明示化）。 */
function firstNonEmptyString(
  ...values: (string | undefined)[]
): string | undefined {
  return values.find((value) => value !== undefined && value !== "");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalStringField(obj: unknown, key: string): string | undefined {
  if (typeof obj !== "object" || obj === null) {
    return undefined;
  }
  const value = (obj as Record<string, unknown>)[key];
  return typeof value === "string" ? value : undefined;
}

function appendReasoningFieldsIfSupported(
  msg: ChatCompletionAssistantMessageParam & {
    reasoning?: string;
    reasoning_content?: string;
    reasoning_details?: any[];
  },
  options: CompletionOptions,
  prevMessage?: ChatMessage,
  providerFlags?: {
    includeReasoningField?: boolean;
    includeReasoningDetailsField?: boolean;
    includeReasoningContentField?: boolean;
  },
) {
  const includeReasoning = providerFlags?.includeReasoningField === true;
  const includeReasoningDetails =
    providerFlags?.includeReasoningDetailsField === true;
  const includeReasoningContent =
    providerFlags?.includeReasoningContentField === true;
  if (!includeReasoning && !includeReasoningDetails && !includeReasoningContent)
    return;

  const hasThinkingContent = prevMessage?.role === "thinking";

  // DeepSeek Reasoner requires reasoning_content on every assistant message,
  // even when no thinking message precedes it (e.g. resumed sessions).
  // Default to empty string to avoid 400 "Missing reasoning_content field".
  if (includeReasoningContent) {
    msg.reasoning_content = hasThinkingContent
      ? stripImages(prevMessage.content)
      : "";
  }

  if (!hasThinkingContent) return;

  const reasoningDetailsValue =
    prevMessage.reasoning_details ??
    (prevMessage.signature !== undefined && prevMessage.signature !== ""
      ? [{ signature: prevMessage.signature }]
      : undefined);

  // Claude-specific safeguard: prevent errors when switching to Claude after another model.
  // Claude requires a signed reasoning_details block; if missing, we must omit both fields.
  // This check is done before adding any fields to avoid deletes.
  if (
    includeReasoningDetails &&
    options.model.includes("claude") &&
    !(
      Array.isArray(reasoningDetailsValue) &&
      reasoningDetailsValue.some(
        (d: ReasoningDetailItem | null | undefined) =>
          d?.signature !== undefined && d.signature !== "",
      )
    )
  ) {
    console.warn(
      "Omitting reasoning fields for Claude: no signature present in reasoning_details",
    );
    return;
  }

  if (includeReasoningDetails && reasoningDetailsValue !== undefined) {
    msg.reasoning_details = reasoningDetailsValue;
  }
  if (includeReasoning) {
    msg.reasoning = stripImages(prevMessage.content);
  }
}

export function toChatMessage(
  message: ChatMessage,
  options: CompletionOptions,
  prevMessage?: ChatMessage,
  providerFlags?: {
    includeReasoningField?: boolean;
    includeReasoningDetailsField?: boolean;
    includeReasoningContentField?: boolean;
  },
): ChatCompletionMessageParam | null {
  if (message.role === "tool") {
    return {
      role: "tool",
      content: message.content,
      tool_call_id: message.toolCallId,
    };
  }
  if (message.role === "system") {
    return {
      role: "system",
      content: message.content,
    };
  }
  if (message.role === "thinking") {
    // Return null - thinking messages are merged into following assistant messages
    return null;
  }

  if (message.role === "assistant") {
    // Base assistant message
    const msg: ChatCompletionAssistantMessageParam & {
      reasoning?: string;
      reasoning_content?: string;
      reasoning_details?: any[];
    } = {
      role: "assistant",
      content:
        typeof message.content === "string"
          ? message.content !== ""
            ? message.content
            : " " // LM Studio (and other providers) don't accept empty content
          : message.content
              .filter((part) => part.type === "text")
              .map((part) => part),
    };

    // Add tool calls if present
    if (message.toolCalls) {
      // name / arguments と同じ定型で、id / type の欠落も既定値で埋める。
      // `!` は型だけ通し、欠落時に OpenAI 不正リクエストを生む。
      msg.tool_calls = message.toolCalls.map((toolCall) => ({
        id: toolCall.id ?? "",
        type: toolCall.type ?? "function",
        function: {
          name: toolCall.function?.name ?? "",
          arguments:
            toolCall.function?.arguments !== undefined &&
            toolCall.function.arguments !== ""
              ? toolCall.function.arguments
              : "{}",
        },
      }));
    }

    // Preserving reasoning blocks
    appendReasoningFieldsIfSupported(msg, options, prevMessage, providerFlags);

    return msg;
  }
  if (typeof message.content === "string") {
    return {
      role: "user",
      content: message.content,
    };
  }

  // If no multi-media is in the message, just send as text
  // for compatibility with OpenAI-"compatible" servers
  // that don't support multi-media format
  return {
    role: "user",
    content: message.content.some((item) => item.type !== "text")
      ? message.content.map((part) => {
          if (part.type === "imageUrl") {
            return {
              type: "image_url" as const,
              image_url: {
                url: part.imageUrl.url,
                detail: "auto" as const,
              },
            };
          }
          return part;
        })
      : message.content
          .map((item) => (item as TextMessagePart).text)
          .join("") || " ",
  };
}

export function toChatBody(
  messages: ChatMessage[],
  options: CompletionOptions,
  providerFlags?: {
    includeReasoningField?: boolean;
    includeReasoningDetailsField?: boolean;
    includeReasoningContentField?: boolean;
  },
): ChatCompletionCreateParams {
  const params: ChatCompletionCreateParams = {
    messages: messages
      .map((m, index) =>
        toChatMessage(m, options, messages[index - 1], providerFlags),
      )
      .filter((m): m is ChatCompletionMessageParam => m !== null),
    model: options.model,
    max_tokens: options.maxTokens,
    temperature: options.temperature,
    top_p: options.topP,
    frequency_penalty: options.frequencyPenalty,
    presence_penalty: options.presencePenalty,
    stream: options.stream ?? true,
    stop: options.stop,
    prediction: options.prediction,
    tool_choice: options.toolChoice,
  };

  if (options.tools !== undefined && options.tools.length > 0) {
    params.tools = options.tools
      // 型上 type は "function" 固定だが、設定由来で欠ける場合に備える
      .filter((tool) => {
        const type: unknown = tool.type;
        return type === undefined || type === "function";
      })
      .map((tool) => ({
        type: tool.type,
        function: {
          name: tool.function.name,
          description: tool.function.description,
          parameters: tool.function.parameters,
          strict: tool.function.strict,
        },
      }));
  }

  return params;
}

export function toCompleteBody(
  prompt: string,
  options: CompletionOptions,
): CompletionCreateParams {
  return {
    prompt,
    model: options.model,
    max_tokens: options.maxTokens,
    temperature: options.temperature,
    top_p: options.topP,
    frequency_penalty: options.frequencyPenalty,
    presence_penalty: options.presencePenalty,
    stream: options.stream ?? true,
    stop: options.stop,
  };
}

export function toFimBody(
  prefix: string,
  suffix: string,
  options: CompletionOptions,
): FimCreateParamsStreaming {
  return {
    model: options.model,
    prompt: prefix,
    suffix,
    max_tokens: options.maxTokens,
    temperature: options.temperature,
    top_p: options.topP,
    frequency_penalty: options.frequencyPenalty,
    presence_penalty: options.presencePenalty,
    stop: options.stop,
    stream: true,
  } satisfies FimCreateParamsStreaming;
}

export function fromChatResponse(response: ChatCompletion): ChatMessage[] {
  const messages: ChatMessage[] = [];
  // API 応答のため choices が空の場合もある
  const message = response.choices[0]?.message as
    | (ChatCompletionMessage & {
        reasoning?: string;
        reasoning_content?: string;
        reasoning_details?: ReasoningDetailItem[];
      })
    | undefined;

  if (message === undefined) {
    return messages;
  }

  // Check for reasoning content first (similar to fromChatCompletionChunk)
  const reasoningContent =
    message.reasoning_content !== undefined && message.reasoning_content !== ""
      ? message.reasoning_content
      : message.reasoning !== undefined && message.reasoning !== ""
        ? message.reasoning
        : undefined;
  if (reasoningContent !== undefined) {
    const thinkingMessage: ThinkingChatMessage = {
      role: "thinking",
      content: reasoningContent,
    };

    // Preserve reasoning_details if present
    if (message.reasoning_details !== undefined) {
      thinkingMessage.reasoning_details = message.reasoning_details;
      // Extract signature from reasoning_details if available
      const signature = message.reasoning_details[0]?.signature;
      if (signature !== undefined && signature !== "") {
        thinkingMessage.signature = signature;
      }
    }

    messages.push(thinkingMessage);
  }

  // Then add the assistant message
  const toolCall = message.tool_calls?.[0];
  if (toolCall !== undefined) {
    messages.push({
      role: "assistant",
      content: "",
      toolCalls: message.tool_calls
        ?.filter((tc): tc is ChatCompletionMessageFunctionToolCall => {
          // 型上 type は "function" 固定だが、API 応答では欠ける場合がある
          const type: unknown = tc.type;
          return type === undefined || type === "function";
        })
        .map((tc) => ({
          id: tc.id,
          type: "function" as const,
          function: {
            // SDK 型では function 必須だが、API 応答では欠ける場合がある
            name: optionalStringField(tc.function, "name"),
            arguments: optionalStringField(tc.function, "arguments"),
          },
        })),
    });
  } else {
    messages.push({
      role: "assistant",
      content: message.content ?? "",
    });
  }

  return messages;
}

export function fromChatCompletionChunk(
  // SSE / API 応答由来で形が保証されないため unknown で受け、境界で検証する
  chunk: unknown,
): ChatMessage | undefined {
  if (!isRecord(chunk) || !Array.isArray(chunk.choices)) {
    return undefined;
  }
  const firstChoice: unknown = chunk.choices[0];
  const delta = (isRecord(firstChoice) ? firstChoice.delta : undefined) as
    | (ChatCompletionChunk.Choice.Delta & {
        reasoning?: string;
        reasoning_content?: string;
        reasoning_details?: {
          signature?: string;
        }[];
      })
    | undefined;

  if (
    delta?.content !== undefined &&
    delta.content !== null &&
    delta.content !== ""
  ) {
    return {
      role: "assistant",
      content: delta.content,
    };
  } else if (delta?.tool_calls !== undefined) {
    const toolCalls = delta.tool_calls
      .filter((tool_call) => {
        const type: unknown = tool_call.type;
        return type === undefined || type === "function";
      })
      .map((tool_call) => ({
        id: tool_call.id,
        type: "function" as const,
        function: {
          name: optionalStringField(tool_call.function, "name"),
          arguments: optionalStringField(tool_call.function, "arguments"),
        },
      }));

    if (toolCalls.length > 0) {
      return {
        role: "assistant",
        content: "",
        toolCalls,
      };
    }
  } else if (
    (delta?.reasoning_content !== undefined &&
      delta.reasoning_content !== "") ||
    (delta?.reasoning !== undefined && delta.reasoning !== "") ||
    (delta?.reasoning_details !== undefined &&
      delta.reasoning_details.length > 0)
  ) {
    const message: ThinkingChatMessage = {
      role: "thinking",
      content:
        delta.reasoning_content !== undefined && delta.reasoning_content !== ""
          ? delta.reasoning_content
          : delta.reasoning !== undefined && delta.reasoning !== ""
            ? delta.reasoning
            : "",
      signature: delta.reasoning_details?.[0]?.signature,
      reasoning_details: delta.reasoning_details,
    };
    return message;
  }

  return undefined;
}

function handleTextDeltaEvent(
  e: ResponseTextDeltaEvent,
): ChatMessage | undefined {
  return e.delta ? { role: "assistant", content: e.delta } : undefined;
}

interface FunctionCallArgsDeltaEvent {
  type?: string;
  item?: { name?: string; call_id?: string; id?: string };
  delta?: string | { arguments?: string };
  arguments?: string;
}

function handleFunctionCallArgsDelta(
  e: FunctionCallArgsDeltaEvent,
): ChatMessage | undefined {
  const item = e.item ?? {};
  const name = typeof item.name === "string" ? item.name : undefined;
  const argDelta =
    typeof e.delta === "string" ? e.delta : (e.delta?.arguments ?? e.arguments);
  if (typeof argDelta === "string" && argDelta.length > 0) {
    const call_id =
      item.call_id !== undefined && item.call_id !== ""
        ? item.call_id
        : item.id !== undefined && item.id !== ""
          ? item.id
          : "";
    const toolCalls: ToolCallDelta[] = [
      {
        id: call_id,
        type: "function",
        function: { name: name ?? "", arguments: argDelta },
      },
    ];
    const assistant: AssistantChatMessage = {
      role: "assistant",
      content: "",
      toolCalls,
    };
    return assistant;
  }
  return undefined;
}

function handleOutputItemAdded(
  e: ResponseOutputItemAddedEvent,
): ChatMessage | undefined {
  const { item } = e;
  if (item.type === "reasoning") {
    const details: any[] = [];
    if (item.id) details.push({ type: "reasoning_id", id: item.id });
    if (
      item.encrypted_content !== undefined &&
      item.encrypted_content !== null &&
      item.encrypted_content !== ""
    ) {
      details.push({
        type: "encrypted_content",
        encrypted_content: item.encrypted_content,
      });
    }
    if (Array.isArray(item.summary)) {
      for (const part of item.summary as unknown[]) {
        // API 応答のため summary の要素形は保証されない
        if (
          typeof part === "object" &&
          part !== null &&
          (part as { type?: unknown }).type === "summary_text" &&
          typeof (part as { text?: unknown }).text === "string"
        ) {
          details.push({
            type: "summary_text",
            text: (part as { text: string }).text,
          });
        }
      }
    }
    return {
      role: "thinking",
      content: "",
      reasoning_details: details,
      metadata: {
        reasoningId: item.id,
        encrypted_content: item.encrypted_content ?? undefined,
      },
    } satisfies ThinkingChatMessage;
  }
  if (item.type === "message") {
    return {
      role: "assistant",
      content: "",
      metadata: { responsesOutputItemId: item.id },
    };
  }
  if (item.type === "function_call") {
    const toolCalls: ToolCallDelta[] = item.name
      ? [
          {
            id: item.call_id || item.id,
            type: "function",
            function: { name: item.name, arguments: item.arguments || "" },
          },
        ]
      : [];
    return {
      role: "assistant",
      content: "",
      toolCalls,
      metadata: { responsesOutputItemId: item.id },
    } satisfies AssistantChatMessage;
  }
  return undefined;
}

// encrypted_content is only available at output_item.done, not at .added
function handleOutputItemDone(
  e: ResponseOutputItemDoneEvent,
): ChatMessage | undefined {
  const { item } = e;
  if (
    item.type === "reasoning" &&
    item.encrypted_content !== undefined &&
    item.encrypted_content !== null &&
    item.encrypted_content !== ""
  ) {
    return {
      role: "thinking",
      content: "",
      reasoning_details: [
        ...(item.id ? [{ type: "reasoning_id", id: item.id }] : []),
        {
          type: "encrypted_content",
          encrypted_content: item.encrypted_content,
        },
      ],
      metadata: {
        reasoningId: item.id,
        encrypted_content: item.encrypted_content,
      },
    } satisfies ThinkingChatMessage;
  }
  return undefined;
}

function handleReasoningSummaryDelta(
  e: ResponseReasoningSummaryTextDeltaEvent,
): ChatMessage | undefined {
  const details: any[] = [{ type: "summary_text", text: e.delta }];
  if ((e as WithItemId<ResponseReasoningSummaryTextDeltaEvent>).item_id)
    details.push({
      type: "reasoning_id",
      id: (e as WithItemId<ResponseReasoningSummaryTextDeltaEvent>).item_id,
    });
  const thinking: ThinkingChatMessage = {
    role: "thinking",
    content: e.delta,
    reasoning_details: details,
  };
  return thinking;
}

function handleReasoningSummaryDone(
  e: ResponseReasoningSummaryTextDoneEvent,
): ChatMessage | undefined {
  const details: any[] = [];
  if (e.text) details.push({ type: "summary_text", text: e.text });
  if ((e as WithItemId<ResponseReasoningSummaryTextDoneEvent>).item_id)
    details.push({
      type: "reasoning_id",
      id: (e as WithItemId<ResponseReasoningSummaryTextDoneEvent>).item_id,
    });
  const thinking: ThinkingChatMessage = {
    role: "thinking",
    content: e.text,
    reasoning_details: details,
  };
  return thinking;
}

function handleReasoningTextDelta(
  e: ResponseReasoningTextDeltaEvent,
): ChatMessage | undefined {
  const details: any[] = [{ type: "reasoning_text", text: e.delta }];
  if ((e as WithItemId<ResponseReasoningTextDeltaEvent>).item_id)
    details.push({
      type: "reasoning_id",
      id: (e as WithItemId<ResponseReasoningTextDeltaEvent>).item_id,
    });
  const thinking: ThinkingChatMessage = {
    role: "thinking",
    content: e.delta,
    reasoning_details: details,
  };
  return thinking;
}

function handleReasoningTextDone(
  e: ResponseReasoningTextDoneEvent,
): ChatMessage | undefined {
  const details: any[] = [];
  if (e.text) details.push({ type: "reasoning_text", text: e.text });
  if ((e as WithItemId<ResponseReasoningTextDoneEvent>).item_id)
    details.push({
      type: "reasoning_id",
      id: (e as WithItemId<ResponseReasoningTextDoneEvent>).item_id,
    });
  const thinking: ThinkingChatMessage = {
    role: "thinking",
    content: e.text,
    reasoning_details: details,
  };
  return thinking;
}

function handleResponsesStreamEvent(
  e: ResponseStreamEvent,
): ChatMessage | undefined {
  const t = e.type as string;
  if (t === "response.output_text.delta") {
    return handleTextDeltaEvent(e as ResponseTextDeltaEvent);
  }
  if (t === "response.output_text.done") {
    return undefined; // avoid duplicate final text
  }
  if (t === "response.function_call_arguments.delta") {
    return handleFunctionCallArgsDelta(e as FunctionCallArgsDeltaEvent);
  }
  if (t === "response.function_call_arguments.done") {
    return undefined;
  }
  if (t === "response.output_item.added") {
    return handleOutputItemAdded(e as ResponseOutputItemAddedEvent);
  }
  if (t === "response.output_item.done") {
    return handleOutputItemDone(e as ResponseOutputItemDoneEvent);
  }
  if (t === "response.reasoning_summary_text.delta") {
    return handleReasoningSummaryDelta(
      e as ResponseReasoningSummaryTextDeltaEvent,
    );
  }
  if (t === "response.reasoning_summary_text.done") {
    return handleReasoningSummaryDone(
      e as ResponseReasoningSummaryTextDoneEvent,
    );
  }
  if (t === "response.reasoning_text.delta") {
    return handleReasoningTextDelta(e as ResponseReasoningTextDeltaEvent);
  }
  if (t === "response.reasoning_text.done") {
    return handleReasoningTextDone(e as ResponseReasoningTextDoneEvent);
  }
  return undefined;
}

function handleResponsesReasoningItem(
  item: Record<string, unknown>,
): ThinkingChatMessage {
  const details: ReasoningDetailItem[] = [];
  if (typeof item.id === "string") {
    details.push({ type: "reasoning_id", id: item.id });
  }
  if (Array.isArray(item.summary)) {
    for (const s of item.summary as unknown[]) {
      if (
        isRecord(s) &&
        s.type === "summary_text" &&
        typeof s.text === "string"
      ) {
        details.push({ type: "summary_text", text: s.text });
      }
    }
  }
  if (Array.isArray(item.content)) {
    for (const c of item.content as unknown[]) {
      if (
        isRecord(c) &&
        c.type === "reasoning_text" &&
        typeof c.text === "string"
      ) {
        details.push({ type: "reasoning_text", text: c.text });
      }
    }
  }
  if (
    typeof item.encrypted_content === "string" &&
    item.encrypted_content !== ""
  ) {
    details.push({
      type: "encrypted_content",
      encrypted_content: item.encrypted_content,
    });
  }
  const thinking: ThinkingChatMessage = {
    role: "thinking",
    content: "",
    reasoning_details: details,
    metadata: {
      reasoningId: typeof item.id === "string" ? item.id : undefined,
      encrypted_content:
        typeof item.encrypted_content === "string"
          ? item.encrypted_content
          : undefined,
    },
  };
  return thinking;
}

function handleResponsesFinal(
  resp: OpenAIResponse,
): ChatMessage | ChatMessage[] | undefined {
  // Prefer structured output items when present
  // API 応答由来のため output の中身は SDK 型どおりとは限らない。unknown で検証する
  const output: unknown = resp.output;
  if (Array.isArray(output) && output.length > 0) {
    const result: ChatMessage[] = [];
    for (const raw of output as unknown[]) {
      if (!isRecord(raw)) continue;
      const item = raw;
      if (item.type === "reasoning") {
        result.push(handleResponsesReasoningItem(item));
        continue;
      }
      if (item.type === "message") {
        let text = "";
        if (Array.isArray(item.content)) {
          text = (item.content as unknown[])
            .map((c) =>
              isRecord(c) && typeof c.text === "string" ? c.text : "",
            )
            .join("");
        } else if (typeof item.content === "string") {
          text = item.content;
        }
        const assistant: AssistantChatMessage = {
          role: "assistant",
          content: text || "",
          metadata:
            typeof item.id === "string"
              ? { responsesOutputItemId: item.id }
              : undefined,
        };
        result.push(assistant);
        continue;
      }
      if (item.type === "function_call") {
        const name = typeof item.name === "string" ? item.name : undefined;
        const args =
          typeof item.arguments === "string"
            ? item.arguments
            : JSON.stringify(item.arguments ?? "");
        const call_id =
          firstNonEmptyString(
            typeof item.call_id === "string" ? item.call_id : undefined,
            typeof item.id === "string" ? item.id : undefined,
          ) ?? "";
        const toolCalls: ToolCallDelta[] =
          name !== undefined && name !== ""
            ? [
                {
                  id: call_id,
                  type: "function",
                  function: { name, arguments: args },
                },
              ]
            : [];
        const assistant: AssistantChatMessage = {
          role: "assistant",
          content: "",
          toolCalls,
          metadata:
            typeof item.id === "string"
              ? { responsesOutputItemId: item.id }
              : undefined,
        };
        result.push(assistant);
        continue;
      }
    }
    if (result.length > 0) return result;
  }

  // Fallback to output_text when no structured output is present
  if (typeof resp.output_text === "string" && resp.output_text.length > 0) {
    return { role: "assistant", content: resp.output_text };
  }

  return undefined;
}

export function fromResponsesChunk(
  // SSE / API 応答由来で形が保証されないため unknown で受け、境界で検証する
  event: unknown,
): ChatMessage | ChatMessage[] | undefined {
  if (!isRecord(event)) {
    return undefined;
  }
  if (typeof event.type === "string") {
    return handleResponsesStreamEvent(event as unknown as ResponseStreamEvent);
  }
  return handleResponsesFinal(event as unknown as OpenAIResponse);
}

export function mergeReasoningDetails(
  existing: ReasoningDetailItem[] | undefined,
  delta: ReasoningDetailItem[] | undefined,
): ReasoningDetailItem[] | undefined {
  if (!delta) return existing;
  if (!existing) return delta;

  const result = [...existing];

  for (const deltaItem of delta) {
    // Skip items without a type
    if (deltaItem.type === undefined || deltaItem.type === "") {
      continue;
    }

    // Find existing item with the same type
    const existingIndex = result.findIndex(
      (item) => item.type === deltaItem.type,
    );

    if (existingIndex === -1) {
      // No existing item with this type, add new item
      result.push({ ...deltaItem });
    } else {
      // Merge with existing item of the same type
      const existingItem = result[existingIndex];

      // reasoning_details は API 応答由来で null が混ざる場合がある
      for (const [key, value] of Object.entries(deltaItem) as [
        string,
        string | null | undefined,
      ][]) {
        if (value === null || value === undefined) continue;

        if (key === "text" || key === "signature" || key === "summary") {
          // Concatenate text and signature fields
          existingItem[key] = (existingItem[key] ?? "") + value;
        } else if (key !== "type") {
          // Don't overwrite type
          // Overwrite other fields
          existingItem[key] = value;
        }
      }
    }
  }

  return result;
}

function getTextFromMessageContent(content: MessageContent): string {
  if (typeof content === "string") return content;
  return content
    .filter((p): p is TextMessagePart => p.type === "text")
    .map((p) => p.text)
    .join("");
}

function toResponseInputContentList(
  parts: MessagePart[],
): ResponseInputMessageContentList {
  const list: ResponseInputMessageContentList = [];
  for (const part of parts) {
    if (part.type === "text") {
      list.push({ type: "input_text", text: part.text });
    } else if ((part.type as string) === "imageUrl") {
      list.push({
        type: "input_image",
        image_url: part.imageUrl.url,
        detail: "auto",
      });
    }
  }
  return list;
}

/** Emits function_call items for each tool call. Omits `id` when no fc_ ID is available. */
function emitFunctionCallsFromToolCalls(
  toolCalls: ToolCallDelta[],
  fcIds: string[],
  input: ResponseInput,
): void {
  for (let i = 0; i < toolCalls.length; i++) {
    const tc = toolCalls[i];
    const fcId = fcIds[i];

    const name = tc.function?.name;
    const args = tc.function?.arguments;
    const call_id = tc.id;

    if (
      name !== undefined &&
      name !== "" &&
      call_id !== undefined &&
      call_id !== ""
    ) {
      const functionCallItem: ResponseFunctionToolCall = {
        type: "function_call",
        name,
        arguments: typeof args === "string" ? args : "{}",
        call_id,
        id: fcId,
      };
      input.push(functionCallItem);
    }
  }
}

/**
 * Converts a thinking message's reasoning_details into a ResponseReasoningItem.
 * Extracted to reduce cyclomatic complexity in toResponsesInput.
 */
function convertThinkingMessageToReasoningItem(
  msg: ThinkingChatMessage,
): ResponseReasoningItem | undefined {
  const details = msg.reasoning_details ?? [];
  if (!details.length) return undefined;

  let id: string | undefined;
  let summaryText = "";
  let encrypted: string | undefined;
  let reasoningText = "";

  for (const raw of details as Record<string, unknown>[]) {
    const d = raw as {
      type?: string;
      id?: string;
      text?: string;
      encrypted_content?: string;
    };
    if (d.type === "reasoning_id" && d.id !== undefined && d.id !== "")
      id = d.id;
    else if (
      d.type === "encrypted_content" &&
      d.encrypted_content !== undefined &&
      d.encrypted_content !== ""
    )
      encrypted = d.encrypted_content;
    else if (d.type === "summary_text" && typeof d.text === "string")
      summaryText += d.text;
    else if (d.type === "reasoning_text" && typeof d.text === "string")
      reasoningText += d.text;
  }

  // Fallback to metadata if reasoning_details was incomplete
  if (
    (id === undefined || id === "") &&
    typeof msg.metadata?.reasoningId === "string"
  ) {
    id = msg.metadata.reasoningId;
  }
  if (
    (encrypted === undefined || encrypted === "") &&
    typeof msg.metadata?.encrypted_content === "string" &&
    msg.metadata.encrypted_content.length > 0
  ) {
    encrypted = msg.metadata.encrypted_content;
  }

  if (id === undefined || id === "") return undefined;

  const reasoningItem: ResponseReasoningItem = {
    id,
    type: "reasoning",
    summary: [],
  };

  if (summaryText) {
    reasoningItem.summary = [{ type: "summary_text", text: summaryText }];
  }
  if (reasoningText) {
    reasoningItem.content = [{ type: "reasoning_text", text: reasoningText }];
  }
  if (encrypted !== undefined && encrypted !== "") {
    reasoningItem.encrypted_content = encrypted;
  }

  return reasoningItem;
}

export function isItemType<T extends ResponseInputItem & { type: string }>(
  item: ResponseInputItem,
  type: T["type"],
): item is T {
  return "type" in item && item.type === type;
}

function isValidSuccessor(item: ResponseInputItem | undefined): boolean {
  if (!item) return false;
  if (isItemType<ResponseFunctionToolCall>(item, "function_call")) return true;
  if ("type" in item && item.type === "message") return true;
  if ("role" in item && item.role === "assistant") return true;
  return false;
}

/**
 * Fixes sequencing/ID issues that cause OpenAI Responses API 400 errors:
 * - Removes reasoning without encrypted_content; strips id from subsequent items
 * - Removes reasoning not followed by function_call or message
 * - Removes orphaned function_call_output with no matching function_call
 */
function sanitizeResponsesInput(input: ResponseInput): ResponseInput {
  const skipIndices = new Set<number>();
  const stripIdIndices = new Set<number>();

  for (let i = 0; i < input.length; i++) {
    if (!isItemType<ResponseReasoningItem>(input[i], "reasoning")) continue;
    const reasoning = input[i] as ResponseReasoningItem;

    if (
      reasoning.encrypted_content === undefined ||
      reasoning.encrypted_content === null ||
      reasoning.encrypted_content === ""
    ) {
      // Can't pass reasoning without encrypted_content; strip id from
      // subsequent items so the API doesn't expect the missing reasoning
      skipIndices.add(i);
      for (let j = i + 1; j < input.length; j++) {
        if (
          isItemType<ResponseFunctionToolCall>(input[j], "function_call") ||
          ("type" in input[j] && input[j].type === "message")
        ) {
          stripIdIndices.add(j);
        } else {
          break;
        }
      }
      continue;
    }

    if (!isValidSuccessor(input[i + 1])) {
      skipIndices.add(i);
    }
  }

  const result: ResponseInput = [];
  for (let i = 0; i < input.length; i++) {
    if (skipIndices.has(i)) continue;
    if (stripIdIndices.has(i)) {
      const { id: _id, ...rest } = input[i] as ResponseFunctionToolCall;
      result.push(rest);
    } else {
      result.push(input[i]);
    }
  }

  // Remove orphaned function_call_outputs
  const validCallIds = new Set<string>();
  for (const item of result) {
    if (isItemType<ResponseFunctionToolCall>(item, "function_call")) {
      // `call_id` is optional in the Responses API types.
      if (item.call_id) {
        validCallIds.add(item.call_id);
      }
    }
  }
  return result.filter((item) => {
    if (
      !isItemType<ResponseInputItem.FunctionCallOutput>(
        item,
        "function_call_output",
      )
    )
      return true;

    const callId = item.call_id;
    return callId !== undefined && callId !== null && callId !== ""
      ? validCallIds.has(callId)
      : false;
  });
}

export function toResponsesInput(messages: ChatMessage[]): ResponseInput {
  const input: ResponseInput = [];

  const pushMessage = (
    role: "user" | "assistant" | "system" | "developer",
    content: string | ResponseInputMessageContentList,
  ) => {
    const normalizedRole: "user" | "assistant" | "system" | "developer" =
      role === "system" ? "developer" : role;
    const easyMsg: EasyInputMessage = {
      role: normalizedRole,
      content,
      type: "message",
    };
    input.push(easyMsg);
  };

  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    switch (msg.role) {
      case "system": {
        const content = getTextFromMessageContent(msg.content);
        pushMessage("developer", content || "");
        break;
      }
      case "user": {
        if (typeof msg.content === "string") {
          pushMessage("user", msg.content);
        } else if (Array.isArray(msg.content)) {
          const parts = toResponseInputContentList(msg.content);
          pushMessage("user", parts.length ? parts : "");
        }
        break;
      }
      case "assistant": {
        const text = getTextFromMessageContent(msg.content);
        const toolCalls = msg.toolCalls;

        // Separate fc_ IDs (for function_calls) from msg_ IDs (for messages)
        const allRespIds =
          (msg.metadata?.responsesOutputItemIds as string[] | undefined) ?? [];
        const respId = msg.metadata?.responsesOutputItemId as
          string | undefined;
        const fcIds = allRespIds.filter((id) => id.startsWith("fc_"));
        if (fcIds.length === 0 && respId?.startsWith("fc_") === true) {
          fcIds.push(respId);
        }
        const msgId =
          allRespIds.find((id) => id.startsWith("msg_")) ??
          (respId?.startsWith("msg_") === true ? respId : undefined);

        if (Array.isArray(toolCalls) && toolCalls.length > 0) {
          emitFunctionCallsFromToolCalls(toolCalls, fcIds, input);

          if (text.trim() !== "") {
            if (msgId !== undefined && msgId !== "") {
              const outputMessageItem: ResponseOutputMessage = {
                id: msgId,
                role: "assistant",
                type: "message",
                status: "completed",
                content: [
                  {
                    type: "output_text",
                    text,
                    annotations: [],
                  } satisfies ResponseOutputText,
                ],
              };
              input.push(outputMessageItem);
            } else {
              pushMessage("assistant", text);
            }
          }
        } else if (msgId !== undefined && msgId !== "") {
          const outputMessageItem: ResponseOutputMessage = {
            id: msgId,
            role: "assistant",
            type: "message",
            status: "completed",
            content: [
              {
                type: "output_text",
                text: text || "",
                annotations: [],
              } satisfies ResponseOutputText,
            ],
          };
          input.push(outputMessageItem);
        } else {
          pushMessage("assistant", text || "");
        }
        break;
      }
      case "tool": {
        const call_id = msg.toolCallId;
        const output =
          typeof msg.content === "string"
            ? msg.content
            : JSON.stringify(msg.content);
        const functionCallOutput: ResponseInputItem = {
          type: "function_call_output",
          call_id,
          output,
        };
        input.push(functionCallOutput);
        break;
      }
      case "thinking": {
        const reasoningItem = convertThinkingMessageToReasoningItem(msg);
        if (reasoningItem) {
          input.push(reasoningItem);
        }
        break;
      }
    }
  }

  return sanitizeResponsesInput(input);
}

export type LlmApiRequestType =
  | "chat"
  | "streamChat"
  | "complete"
  | "streamComplete"
  | "streamFim"
  | "embed"
  | "rerank"
  | "list";
