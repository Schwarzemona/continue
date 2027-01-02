// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  ContentBlockParam,
  MessageCreateParams,
  MessageParam,
  RawMessageStreamEvent,
  Tool,
  ToolUseBlockParam,
} from "@anthropic-ai/sdk/resources";
import { streamSse } from "@continuedev/fetch";
import type { OpenAI } from "openai/index";
import type {
  ChatCompletion,
  ChatCompletionChunk,
  ChatCompletionContentPartRefusal,
  ChatCompletionContentPartText,
  ChatCompletionCreateParamsNonStreaming,
  ChatCompletionCreateParamsStreaming,
  Completion,
  CompletionCreateParamsNonStreaming,
  CompletionCreateParamsStreaming,
  CompletionUsage,
} from "openai/resources/index";
import type { ChatCompletionCreateParams } from "openai/resources/index.js";
import type { AnthropicConfig } from "../types.js";
import {
  chatChunk,
  chatChunkFromDelta,
  customFetch,
  usageChatChunk,
} from "../util.js";
import { EMPTY_CHAT_COMPLETION } from "../util/emptyChatCompletion.js";
import { safeParseArgs } from "../util/parseArgs.js";
import { extractBase64FromDataUrl } from "../util/url.js";
import type { CachingStrategyName } from "./AnthropicCachingStrategies.js";
import { CACHING_STRATEGIES } from "./AnthropicCachingStrategies.js";
import {
  addCacheControlToLastTwoUserMessages,
  getAnthropicHeaders,
  getAnthropicMediaTypeFromDataUrl,
  openAiToolChoiceToAnthropicToolChoice,
  openaiToolToAnthropicTool,
} from "./AnthropicUtils.js";
import type {
  BaseLlmApi,
  CreateRerankResponse,
  FimCreateParamsStreaming,
  RerankCreateParams,
} from "./base.js";

// OpenAI 型にない cache_read/write_tokens を併せて返すための拡張。
type PromptTokensDetailsWithCache = CompletionUsage["prompt_tokens_details"] & {
  cache_read_tokens: number;
  cache_write_tokens: number;
};

// 思考テキストと signature は OpenAI 形式ブリッジでは本文(delta.content)外の
// 専用チャネルで送出する(Gemini の GeminiReasoningDelta と同様の拡張型)
interface AnthropicReasoningDelta
  extends OpenAI.Chat.Completions.ChatCompletionChunk.Choice.Delta {
  reasoning_content?: string;
  reasoning_signature?: string;
}

// API 応答 JSON は外部入力のため、unknown で受けて必要なフィールドだけ検証する。
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function numberOrZero(value: unknown): number {
  return typeof value === "number" ? value : 0;
}

function stringOrUndefined(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export class AnthropicApi implements BaseLlmApi {
  apiBase: string = "https://api.anthropic.com/v1/";

  constructor(
    protected config: AnthropicConfig & {
      cachingStrategy?: CachingStrategyName;
    },
  ) {
    this.apiBase = config.apiBase ?? this.apiBase;
    if (!this.apiBase.endsWith("/")) {
      this.apiBase += "/";
    }
  }

  private _convertBody(oaiBody: ChatCompletionCreateParams) {
    // Step 1: Convert to clean Anthropic body (no caching)
    const cleanBody = this._convertToCleanAnthropicBody(oaiBody);

    // Step 2: Apply caching strategy
    const cachingStrategy =
      CACHING_STRATEGIES[this.config.cachingStrategy ?? "systemAndTools"];
    const result = cachingStrategy(cleanBody);

    // Step 3: Cache last two user messages for conversation turn caching
    // Skip when caching is disabled
    if ((this.config.cachingStrategy ?? "systemAndTools") !== "none") {
      addCacheControlToLastTwoUserMessages(result.messages);
    }

    return result;
  }

  private maxTokensForModel(model: string): number {
    if (model.includes("haiku")) {
      return 8192;
    }
    return 32_000;
  }

  public _convertToCleanAnthropicBody(
    oaiBody: ChatCompletionCreateParams,
  ): MessageCreateParams {
    let stop = undefined;
    if (Array.isArray(oaiBody.stop)) {
      stop = oaiBody.stop.filter((x) => x.trim() !== "");
    } else if (typeof oaiBody.stop === "string" && oaiBody.stop.trim() !== "") {
      stop = [oaiBody.stop];
    }

    const systemMessage = oaiBody.messages.find(
      (msg) => msg.role === "system",
    )?.content;

    // TODO support custom tools
    const functionTools = oaiBody.tools?.filter((t) => t.type === "function");
    let tools: Tool[] | undefined = undefined;

    if (
      oaiBody.tool_choice !== "none" &&
      functionTools &&
      functionTools.length > 0
    ) {
      if (
        typeof oaiBody.tool_choice !== "string" &&
        oaiBody.tool_choice?.type === "allowed_tools"
      ) {
        // 呼び出し側の履歴由来で allowed_tools 自体が欠けた形もあり得るため、
        // 型の上では必須でも unknown で受けて実行時に検証する。
        const allowedToolsField: unknown = oaiBody.tool_choice.allowed_tools;
        const allowedToolNames = new Set<string>(
          isRecord(allowedToolsField) && Array.isArray(allowedToolsField.tools)
            ? allowedToolsField.tools.flatMap((tool: unknown) =>
                isRecord(tool) && typeof tool.name === "string"
                  ? [tool.name]
                  : [],
              )
            : [],
        );
        const allowedTools = functionTools.filter((t) =>
          allowedToolNames.has(t.function.name),
        );
        tools = allowedTools.map(openaiToolToAnthropicTool);
      } else {
        tools = functionTools.map(openaiToolToAnthropicTool);
      }
    }

    // Anthropic replaced sampling options with `thinking` / `output_config`, and
    // the SDK no longer types `top_k`, `top_p` or `temperature` on
    // `MessageCreateParams`, so they are not forwarded.
    // core/llm/llms/Anthropic.ts と同じ慣習: 5系列以降は thinking の既定が adaptive で、
    // 深さは output_config.effort が担う。CLI の "none" は明示オフ(disabled)として扱う
    // (GUI(core)の推論OFFと同じ、強制無効化)。
    const reasoningEffort = oaiBody.reasoning_effort;
    const thinkingEnabled =
      reasoningEffort !== undefined &&
      reasoningEffort !== null &&
      reasoningEffort !== "none";
    const anthropicBody: MessageCreateParams = {
      messages: this._convertMessages(
        oaiBody.messages.filter((msg) => msg.role !== "system"),
      ),
      system:
        typeof systemMessage === "string"
          ? [
              {
                type: "text",
                text: systemMessage,
              },
            ]
          : systemMessage,
      max_tokens: oaiBody.max_tokens ?? this.maxTokensForModel(oaiBody.model), // max_tokens is required
      model: oaiBody.model,
      stop_sequences: stop,
      stream: oaiBody.stream ?? undefined,
      tools,
      tool_choice: openAiToolChoiceToAnthropicToolChoice(oaiBody.tool_choice),
      thinking: thinkingEnabled
        ? {
            type: "adaptive",
            display: "summarized",
          }
        : reasoningEffort === "none"
          ? { type: "disabled" }
          : undefined,
      output_config: thinkingEnabled
        ? ({ effort: reasoningEffort } as MessageCreateParams["output_config"])
        : undefined,
    };

    return anthropicBody;
  }

  private convertToolCallsToBlocks(
    toolCall: OpenAI.Chat.Completions.ChatCompletionMessageFunctionToolCall,
  ): ToolUseBlockParam | undefined {
    const toolCallId = toolCall.id;
    // 履歴由来の tool_call では function 自体が欠けた形もあり得るため、
    // 型の上では必須でも実行時に存在を確認する。
    const toolName = (toolCall.function as { name?: string } | undefined)?.name;
    if (toolCallId !== "" && toolName !== undefined && toolName !== "") {
      return {
        type: "tool_use",
        id: toolCallId,
        name: toolName,
        input: safeParseArgs(
          toolCall.function.arguments,
          `${toolName} ${toolCallId}`,
        ),
      };
    }
  }

  // 1. ignores empty content
  // 2. converts string content to text parts
  // 3. converts text and refusal parts to text blocks
  // 4. converts image parts to image blocks
  private convertMessageContentToBlocks(
    content:
      | string
      | OpenAI.Chat.Completions.ChatCompletionContentPart[]
      | (ChatCompletionContentPartText | ChatCompletionContentPartRefusal)[],
  ): ContentBlockParam[] {
    const blocks: ContentBlockParam[] = [];
    if (typeof content === "string") {
      if (content) {
        blocks.push({
          type: "text",
          text: content,
        });
      }
    } else {
      const supportedParts = content.filter(
        (p) =>
          p.type === "text" || p.type === "image_url" || p.type === "refusal",
      );
      for (const part of supportedParts) {
        if (part.type === "image_url") {
          // 履歴由来のパートでは url が欠けた形もあり得るため、
          // 型の上では必須でも実行時に存在を確認する。
          const dataUrl = part.image_url.url as string | undefined;
          if (dataUrl?.startsWith("data:") === true) {
            const base64Data = extractBase64FromDataUrl(dataUrl);
            if (base64Data !== undefined && base64Data !== "") {
              blocks.push({
                type: "image",
                source: {
                  type: "base64",
                  media_type: getAnthropicMediaTypeFromDataUrl(dataUrl),
                  data: base64Data,
                },
              });
            } else {
              console.warn(
                "Anthropic: skipping image with invalid data URL format",
                dataUrl,
              );
            }
          }
        } else {
          const text = part.type === "text" ? part.text : part.refusal;
          if (text) {
            blocks.push({
              type: "text",
              text,
            });
          }
        }
      }
    }
    return blocks;
  }

  private getContentBlocksFromChatMessage(
    message: OpenAI.Chat.Completions.ChatCompletionMessageParam,
  ): ContentBlockParam[] {
    switch (message.role) {
      // One tool message = one tool_result block
      case "tool":
        return [
          {
            type: "tool_result",
            tool_use_id: message.tool_call_id,
            content: message.content,
          },
        ];
      case "user":
        return this.convertMessageContentToBlocks(message.content);
      case "assistant": {
        const blocks: ContentBlockParam[] = [];
        // thinking ブロックは signature がなければ再送しない(core と同じ慣習: signature なし thinking は strip)
        const assistantWithReasoning =
          message as OpenAI.Chat.Completions.ChatCompletionAssistantMessageParam & {
            reasoning_content?: string;
            reasoning_signature?: string;
          };
        if (
          assistantWithReasoning.reasoning_content !== undefined &&
          assistantWithReasoning.reasoning_content !== "" &&
          assistantWithReasoning.reasoning_signature !== undefined &&
          assistantWithReasoning.reasoning_signature !== ""
        ) {
          blocks.push({
            type: "thinking",
            thinking: assistantWithReasoning.reasoning_content,
            signature: assistantWithReasoning.reasoning_signature,
          });
        }
        if (
          message.content !== null &&
          message.content !== undefined &&
          message.content !== ""
        ) {
          blocks.push(...this.convertMessageContentToBlocks(message.content));
        }
        // If any tool calls are present, always put them last
        // Loses order vs what was originally sent, but they typically come last
        for (const toolCall of message.tool_calls ?? []) {
          if (toolCall.type !== "function") {
            // TODO support custom tool calls
            continue;
          }
          const block = this.convertToolCallsToBlocks(toolCall);
          if (block) {
            blocks.push(block);
          }
        }
        return blocks;
      }
      case "developer":
      case "function":
      case "system":
        // system は _convertMessages 側で除外され、system パラメータへ回る。
        // developer / function は Anthropic 側に対応するロールがない
        return [];
      default:
        return [];
    }
  }

  private _convertMessages(
    msgs: OpenAI.Chat.Completions.ChatCompletionMessageParam[],
  ): MessageParam[] {
    const nonSystemMessages = msgs.filter((m) => m.role !== "system");

    const convertedMessages: MessageParam[] = [];
    let currentRole: "user" | "assistant" | undefined = undefined;
    let currentParts: ContentBlockParam[] = [];

    const flushCurrentMessage = () => {
      if (currentRole && currentParts.length > 0) {
        convertedMessages.push({
          role: currentRole,
          content: currentParts,
        });
        currentParts = [];
      }
    };

    for (const message of nonSystemMessages) {
      const newRole =
        message.role === "user" || message.role === "tool"
          ? "user"
          : "assistant";
      if (currentRole !== newRole) {
        flushCurrentMessage();
        currentRole = newRole;
      }
      currentParts.push(...this.getContentBlocksFromChatMessage(message));
    }
    flushCurrentMessage();

    return convertedMessages;
  }

  async chatCompletionNonStream(
    body: ChatCompletionCreateParamsNonStreaming,
    signal: AbortSignal,
  ): Promise<ChatCompletion> {
    const response = await customFetch(this.config.requestOptions)(
      new URL("messages", this.apiBase),
      {
        method: "POST",
        headers: this.getHeaders(),
        body: JSON.stringify(this._convertBody(body)),
        signal,
      },
    );

    if (response.status === 499) {
      return EMPTY_CHAT_COMPLETION;
    }

    const completion: unknown = await response.json().catch(() => undefined);
    if (!response.ok) {
      // エラー応答を空content・usage 0の正常完了として返さない。
      // Anthropicのエラー形は { type: "error", error: { type, message } }
      const errorRecord: Record<string, unknown> = isRecord(completion)
        ? completion
        : {};
      const errorField: unknown = errorRecord.error;
      const errorMessage =
        isRecord(errorField) && typeof errorField.message === "string"
          ? errorField.message
          : `HTTP ${response.status}`;
      throw new Error(
        `Anthropic のリクエストが失敗しました (HTTP ${response.status}): ${errorMessage}`,
      );
    }
    const completionRecord: Record<string, unknown> = isRecord(completion)
      ? completion
      : {};
    const usageField: unknown = completionRecord.usage;
    const usage: Record<string, unknown> = isRecord(usageField)
      ? usageField
      : {};

    // thinking ブロックがある場合は最初の text ブロックを本文として扱い、
    // 思考は reasoning_content/reasoning_signature として分離する。
    // signature はブロック単位のため、thinking が複数ある場合は signature を付けない
    // (signature 無し thinking は再送時に strip され、不正な再送を防げる)
    const contentField: unknown = completionRecord.content;
    const contentBlocks: {
      type?: string;
      text?: string;
      thinking?: string;
      signature?: string;
    }[] = Array.isArray(contentField)
      ? contentField.filter(isRecord).map((block) => ({
          type: stringOrUndefined(block.type),
          text: stringOrUndefined(block.text),
          thinking: stringOrUndefined(block.thinking),
          signature: stringOrUndefined(block.signature),
        }))
      : [];
    const textBlock = contentBlocks.find((b) => b.type === "text");
    const thinkingBlocks = contentBlocks.filter((b) => b.type === "thinking");
    const reasoningText = thinkingBlocks.map((b) => b.thinking ?? "").join("");
    const singleSignature =
      thinkingBlocks.length === 1 ? thinkingBlocks[0].signature : undefined;

    return {
      id: stringOrUndefined(completionRecord.id) ?? "",
      object: "chat.completion",
      model: body.model,
      created: Math.floor(Date.now() / 1000),
      usage: {
        total_tokens:
          numberOrZero(usage.input_tokens) + numberOrZero(usage.output_tokens),
        completion_tokens: numberOrZero(usage.output_tokens),
        prompt_tokens: numberOrZero(usage.input_tokens),
        prompt_tokens_details: {
          cached_tokens: numberOrZero(usage.cache_read_input_tokens),
          cache_read_tokens: numberOrZero(usage.cache_read_input_tokens),
          cache_write_tokens: numberOrZero(usage.cache_creation_input_tokens),
        } as PromptTokensDetailsWithCache,
      },
      choices: [
        {
          logprobs: null,
          finish_reason: "stop",
          message: {
            role: "assistant",
            content: textBlock?.text ?? "",
            refusal: null,
            ...(reasoningText !== ""
              ? { reasoning_content: reasoningText }
              : {}),
            ...(singleSignature !== undefined && singleSignature !== ""
              ? { reasoning_signature: singleSignature }
              : {}),
          },
          index: 0,
        },
      ],
    };
  }

  // This is split off so e.g. VertexAI can use it
  async *handleStreamResponse(response: Response, model: string) {
    let lastToolUseId: string | undefined;
    let lastToolUseName: string | undefined;

    const usage: CompletionUsage = {
      completion_tokens: 0,
      prompt_tokens: 0,
      total_tokens: 0,
    };
    for await (const event of streamSse(response)) {
      // https://docs.anthropic.com/en/api/messages-streaming#event-types
      const rawEvent = event as RawMessageStreamEvent;
      switch (rawEvent.type) {
        case "content_block_start": {
          const blockStartEvent = rawEvent;
          if (blockStartEvent.content_block.type === "tool_use") {
            lastToolUseId = blockStartEvent.content_block.id;
            lastToolUseName = blockStartEvent.content_block.name;
          }
          break;
        }
        case "message_start": {
          const startEvent = rawEvent;
          // SSE イベントはサーバー応答由来のため、型の上では必須の usage が
          // 欠けた形でも落ちないよう実行時に存在を確認する。
          const startUsage = startEvent.message.usage as
            | {
                input_tokens?: number;
                cache_creation_input_tokens?: number | null;
                cache_read_input_tokens?: number | null;
              }
            | undefined;
          usage.prompt_tokens = startUsage?.input_tokens ?? 0;
          usage.prompt_tokens_details = {
            cache_write_tokens: startUsage?.cache_creation_input_tokens ?? 0,
            cache_read_tokens: startUsage?.cache_read_input_tokens ?? 0,
            cached_tokens: startUsage?.cache_read_input_tokens ?? 0,
          } as CompletionUsage["prompt_tokens_details"];
          break;
        }
        case "message_delta": {
          const deltaEvent = rawEvent;
          const deltaUsage = deltaEvent.usage as
            { output_tokens?: number } | undefined;
          usage.completion_tokens = deltaUsage?.output_tokens ?? 0;
          break;
        }
        case "content_block_delta": {
          // https://docs.anthropic.com/en/api/messages-streaming#delta-types
          const blockDeltaEvent = rawEvent;
          switch (blockDeltaEvent.delta.type) {
            case "text_delta":
              yield chatChunk({
                content: blockDeltaEvent.delta.text,
                model,
              });
              break;
            case "input_json_delta":
              if (
                lastToolUseId === undefined ||
                lastToolUseId === "" ||
                lastToolUseName === undefined ||
                lastToolUseName === ""
              ) {
                throw new Error("ツール使用が見つかりませんでした");
              }
              yield chatChunkFromDelta({
                model,
                delta: {
                  tool_calls: [
                    {
                      id: lastToolUseId,
                      type: "function",
                      index: 0,
                      function: {
                        name: lastToolUseName,
                        arguments: blockDeltaEvent.delta.partial_json,
                      },
                    },
                  ],
                },
              });
              break;
            case "thinking_delta":
              // 思考テキストは本文ではなく推論チャンネルへ流す(llama.cpp/Geminiと同じ慣習)
              yield chatChunkFromDelta({
                model,
                delta: {
                  reasoning_content: blockDeltaEvent.delta.thinking,
                } as AnthropicReasoningDelta,
              });
              break;
            case "signature_delta":
              // signature は thinking ブロックの往復(signature検証)に必要
              yield chatChunkFromDelta({
                model,
                delta: {
                  reasoning_signature: blockDeltaEvent.delta.signature,
                } as AnthropicReasoningDelta,
              });
              break;
            case "citations_delta":
              // 引用情報は現状のチャンクへ載せる場所がないため読み飛ばす
              break;
          }
          break;
        }
        case "message_stop":
          // 終了通知そのものでは何も出さない（usage は後段でまとめて出す）
          break;
        case "content_block_stop":
          lastToolUseId = undefined;
          lastToolUseName = undefined;
          break;
        default:
          break;
      }
    }

    yield usageChatChunk({
      model,
      usage: {
        ...usage,
        total_tokens: usage.completion_tokens + usage.prompt_tokens,
      },
    });
  }

  async *chatCompletionStream(
    body: ChatCompletionCreateParamsStreaming,
    signal: AbortSignal,
  ): AsyncGenerator<ChatCompletionChunk> {
    const response = await customFetch(this.config.requestOptions)(
      new URL("messages", this.apiBase),
      {
        method: "POST",
        headers: this.getHeaders(),
        body: JSON.stringify(this._convertBody(body)),
        signal,
      },
    );
    yield* this.handleStreamResponse(response, body.model);
  }

  private getHeaders(): Record<string, string> {
    const enableCaching = this.config.cachingStrategy !== "none";
    return getAnthropicHeaders(this.config.apiKey, enableCaching, this.apiBase);
  }

  completionNonStream(
    _body: CompletionCreateParamsNonStreaming,
    _signal: AbortSignal,
  ): Promise<Completion> {
    return Promise.reject(new Error("メソッドが実装されていません。"));
  }
  // 未実装スタブ。AsyncGenerator 契約のため yield なしで throw する。
  // eslint-disable-next-line require-yield, @typescript-eslint/require-await
  async *completionStream(
    _body: CompletionCreateParamsStreaming,
    _signal: AbortSignal,
  ): AsyncGenerator<Completion> {
    throw new Error("メソッドが実装されていません。");
  }
  // 未実装スタブ。AsyncGenerator 契約のため yield なしで throw する。
  // eslint-disable-next-line require-yield, @typescript-eslint/require-await
  async *fimStream(
    _body: FimCreateParamsStreaming,
    _signal: AbortSignal,
  ): AsyncGenerator<ChatCompletionChunk> {
    throw new Error("メソッドが実装されていません。");
  }

  embed(
    _body: OpenAI.Embeddings.EmbeddingCreateParams,
  ): Promise<OpenAI.Embeddings.CreateEmbeddingResponse> {
    return Promise.reject(new Error("メソッドが実装されていません。"));
  }

  rerank(_body: RerankCreateParams): Promise<CreateRerankResponse> {
    return Promise.reject(new Error("メソッドが実装されていません。"));
  }

  list(): Promise<OpenAI.Models.Model[]> {
    throw new Error("メソッドが実装されていません。");
  }
}
