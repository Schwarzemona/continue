// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { streamResponse } from "@continuedev/fetch";
import { v4 as uuidv4 } from "uuid";
import type {
  AssistantChatMessage,
  ChatMessage,
  CompletionOptions,
  LLMOptions,
  MessagePart,
  TextMessagePart,
  ToolCallDelta,
} from "../../index.js";
import { safeParseToolCallArgs } from "../../tools/parseArgs.js";
import { renderChatMessage } from "../../util/messageContent.js";
import { extractBase64FromDataUrl } from "../../util/url.js";
import { BaseLLM } from "../index.js";
import type { LlmApiRequestType } from "../openaiTypeConverters.js";
import { resolveReasoningEffort } from "../reasoningEfforts.js";
import type {
  GeminiChatContent,
  GeminiChatContentPart,
  GeminiChatRequestBody,
  GeminiChatResponse,
  GeminiFunctionCallContentPart,
  GeminiGenerationConfig,
  GeminiToolFunctionDeclaration,
} from "./gemini-types";
import {
  convertContinueToolToGeminiFunction,
  mergeConsecutiveGeminiMessages,
} from "./gemini-types";

interface GeminiToolCallDelta extends ToolCallDelta {
  extra_content?: {
    google?: {
      thought_signature?: string;
    };
  };
}

class Gemini extends BaseLLM {
  static providerName = "gemini";

  static defaultOptions: Partial<LLMOptions> = {
    model: "gemini-2.5-flash",
    apiBase: "https://generativelanguage.googleapis.com/v1/",
    maxStopWords: 5,
    maxEmbeddingBatchSize: 100,
  };

  protected useOpenAIAdapterFor: (LlmApiRequestType | "*")[] = [
    "chat",
    "embed",
    "list",
    "rerank",
    "streamChat",
    "streamFim",
  ];

  // 補完オプションを Gemini の generationConfig へ変換する
  private convertArgs(options: CompletionOptions): GeminiGenerationConfig {
    const finalOptions: GeminiGenerationConfig = {};
    if (
      options.topK !== undefined &&
      options.topK !== 0 &&
      !Number.isNaN(options.topK)
    ) {
      finalOptions.topK = options.topK;
    }
    if (
      options.topP !== undefined &&
      options.topP !== 0 &&
      !Number.isNaN(options.topP)
    ) {
      finalOptions.topP = options.topP;
    }
    if (options.temperature !== undefined) {
      finalOptions.temperature = options.temperature;
    }
    if (
      options.maxTokens !== undefined &&
      options.maxTokens !== 0 &&
      !Number.isNaN(options.maxTokens)
    ) {
      finalOptions.maxOutputTokens = options.maxTokens;
    }
    if (options.stop) {
      finalOptions.stopSequences = options.stop
        .filter((x) => x.trim() !== "")
        .slice(0, this.maxStopWords ?? Gemini.defaultOptions.maxStopWords);
    }

    // thinkingBudget は旧世代用で、強度の指定は thinkingLevel が担う
    const reasoningEffort = resolveReasoningEffort(options);
    if (reasoningEffort) {
      finalOptions.thinkingConfig = {
        includeThoughts: true,
        thinkingLevel: reasoningEffort,
      };
    }

    return finalOptions;
  }

  protected async *_streamComplete(
    prompt: string,
    signal: AbortSignal,
    options: CompletionOptions,
  ): AsyncGenerator<string> {
    for await (const message of this._streamChat(
      [{ content: prompt, role: "user" }],
      signal,
      options,
    )) {
      yield renderChatMessage(message);
    }
  }

  protected async *_streamChat(
    messages: ChatMessage[],
    signal: AbortSignal,
    options: CompletionOptions,
  ): AsyncGenerator<ChatMessage> {
    const convertedMsgs = messages;

    for await (const message of this.streamChatGemini(
      convertedMsgs,
      signal,
      options,
    )) {
      yield message;
    }
  }

  continuePartToGeminiPart(part: MessagePart): GeminiChatContentPart {
    if (part.type === "text") {
      return {
        text: part.text,
      };
    }

    let data = "";
    if (part.imageUrl.url !== "") {
      const extracted = extractBase64FromDataUrl(part.imageUrl.url);
      if (extracted !== undefined && extracted !== "") {
        data = extracted;
      } else {
        console.warn(
          "Gemini: skipping image with invalid data URL format",
          part.imageUrl.url,
        );
      }
    }

    return {
      inlineData: {
        mimeType: "image/jpeg",
        data,
      },
    };
  }

  public prepareBody(
    messages: ChatMessage[],
    options: CompletionOptions,
    isV1API: boolean,
    includeToolIds: boolean,
  ): GeminiChatRequestBody {
    const toolCallIdToNameMap = new Map<string, string>();
    messages.forEach((msg) => {
      if (msg.role === "assistant" && msg.toolCalls) {
        msg.toolCalls.forEach((call) => {
          if (
            call.id !== undefined &&
            call.id !== "" &&
            call.function?.name !== undefined &&
            call.function.name !== ""
          ) {
            toolCallIdToNameMap.set(call.id, call.function.name);
          }
        });
      }
    });

    // Extract system message for systemInstruction
    let systemInstruction: { parts: { text: string }[] } | undefined =
      undefined;
    const systemMsg = messages.find((msg) => msg.role === "system");
    if (systemMsg) {
      let systemText = "";
      if (typeof systemMsg.content === "string") {
        systemText = systemMsg.content;
      } else if (Array.isArray(systemMsg.content)) {
        const contentArray = systemMsg.content as MessagePart[];
        systemText = contentArray
          .filter((part): part is TextMessagePart => part.type === "text")
          .map((part) => part.text)
          .join("\n");
      } else {
        // 型上は到達しないが、履歴由来で単一パートオブジェクトの場合に備える
        const rawContent: unknown = systemMsg.content;
        if (typeof rawContent === "object" && rawContent !== null) {
          const text = (rawContent as { text?: unknown }).text;
          systemText = typeof text === "string" ? text : "";
        }
      }

      if (systemText) {
        systemInstruction = {
          parts: [{ text: systemText }],
        };
      }
    }

    const body: GeminiChatRequestBody = {
      contents: messages
        .filter((msg) => msg.role !== "system") // Exclude system role from contents
        .map((msg) => {
          if (msg.role === "tool") {
            const functionName = toolCallIdToNameMap.get(msg.toolCallId);
            if (functionName === undefined || functionName === "") {
              console.warn(
                "Sending tool call response for unidentified tool call",
              );
            }
            return {
              role: "user",
              parts: [
                {
                  functionResponse: {
                    id: includeToolIds ? msg.toolCallId : undefined,
                    name:
                      functionName !== undefined && functionName !== ""
                        ? functionName
                        : "unknown",
                    response: {
                      output: msg.content, // "output" key is opinionated - not all functions will output objects
                    },
                  },
                },
              ],
            };
          }
          if (msg.role === "assistant") {
            const assistantMsg: GeminiChatContent = {
              role: "model",
              parts:
                typeof msg.content === "string"
                  ? [{ text: msg.content }]
                  : msg.content.map((part) =>
                      this.continuePartToGeminiPart(part),
                    ),
            };

            if (msg.toolCalls !== undefined && msg.toolCalls.length > 0) {
              (msg.toolCalls as GeminiToolCallDelta[]).forEach(
                (toolCall, index) => {
                  if (
                    toolCall.function?.name !== undefined &&
                    toolCall.function.name !== ""
                  ) {
                    const signatureForCall =
                      toolCall.extra_content?.google?.thought_signature;

                    let thoughtSignature: string | undefined;
                    if (index === 0) {
                      if (typeof signatureForCall === "string") {
                        thoughtSignature = signatureForCall;
                      } else {
                        // Fallback per https://ai.google.dev/gemini-api/docs/thought-signatures
                        // for histories that were not generated by Gemini or are missing signatures.
                        thoughtSignature = "skip_thought_signature_validator";
                      }
                    }

                    assistantMsg.parts.push({
                      functionCall: {
                        name: toolCall.function.name,
                        // パース済み引数オブジェクトを Gemini の args 形として渡す
                        args: safeParseToolCallArgs(
                          toolCall,
                        ) as GeminiFunctionCallContentPart["functionCall"]["args"],
                      },
                      ...(thoughtSignature !== undefined &&
                      thoughtSignature !== ""
                        ? { thoughtSignature }
                        : {}),
                    });
                  }
                },
              );
            }

            return assistantMsg;
          }
          return {
            role: "user",
            parts:
              typeof msg.content === "string"
                ? [{ text: msg.content }]
                : msg.content.map((part) =>
                    this.continuePartToGeminiPart(part),
                  ),
          };
        }),
    };

    body.contents = mergeConsecutiveGeminiMessages(body.contents);
    body.generationConfig = this.convertArgs(options);

    // https://ai.google.dev/gemini-api/docs/api-versions
    if (!isV1API) {
      if (systemInstruction !== undefined) {
        body.systemInstruction = systemInstruction;
      }
      // Convert and add tools if present
      if (options.tools !== undefined && options.tools.length > 0) {
        // Choosing to map all tools to the functionDeclarations of one tool
        // Rather than map each tool to its own tool + functionDeclaration
        // Same difference
        const functions: GeminiToolFunctionDeclaration[] = [];
        options.tools.forEach((tool) => {
          try {
            functions.push(convertContinueToolToGeminiFunction(tool));
          } catch (_e) {
            console.warn(
              `Failed to convert tool to gemini function definition. Skipping: ${JSON.stringify(tool, null, 2)}`,
            );
          }
        });
        if (functions.length) {
          body.tools = [
            {
              functionDeclarations: functions,
            },
          ];
        }
      }
    }
    return body;
  }

  public async *processGeminiResponse(
    stream: AsyncIterable<string>,
  ): AsyncGenerator<ChatMessage> {
    let buffer = "";
    for await (const chunk of stream) {
      buffer += chunk;
      if (buffer.startsWith("[")) {
        buffer = buffer.slice(1);
      }
      if (buffer.endsWith("]")) {
        buffer = buffer.slice(0, -1);
      }
      if (buffer.startsWith(",")) {
        buffer = buffer.slice(1);
      }

      const parts = buffer.split("\n,");

      let foundIncomplete = false;
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        let data: GeminiChatResponse;
        try {
          data = JSON.parse(part) as GeminiChatResponse;
        } catch (_e) {
          foundIncomplete = true;
          continue; // yo!
        }

        if ("error" in data) {
          throw new Error(data.error.message);
        }

        // In case of max tokens reached, gemini will sometimes return content with no parts, even though that doesn't match the API spec
        // API 応答のため candidates/content/parts が欠ける場合がある
        const contentParts = (
          data as {
            candidates?: { content?: { parts?: GeminiChatContentPart[] } }[];
          }
        ).candidates?.[0]?.content?.parts;
        if (contentParts !== undefined) {
          const textParts: MessagePart[] = [];
          const thinkingParts: MessagePart[] = [];
          const toolCalls: ToolCallDelta[] = [];

          // 外側の `part`（分割した JSON 文字列）と区別するため、contentPart と呼ぶ。
          for (const contentPart of contentParts) {
            if ("text" in contentPart) {
              // thought: true のテキストは回答本文ではなく推論として扱う
              if (contentPart.thought === true) {
                thinkingParts.push({ type: "text", text: contentPart.text });
              } else {
                textParts.push({ type: "text", text: contentPart.text });
              }
            } else if ("functionCall" in contentPart) {
              const thoughtSignature = contentPart.thoughtSignature;
              toolCalls.push({
                type: "function",
                id: contentPart.functionCall.id ?? uuidv4(),
                function: {
                  name: contentPart.functionCall.name,
                  arguments:
                    typeof contentPart.functionCall.args === "string"
                      ? contentPart.functionCall.args
                      : JSON.stringify(contentPart.functionCall.args),
                },
                ...(thoughtSignature !== undefined && thoughtSignature !== ""
                  ? {
                      extra_content: {
                        google: {
                          thought_signature: thoughtSignature,
                        },
                      },
                    }
                  : {}),
              });
            } else {
              // Note: function responses shouldn't be streamed, images not supported
              console.warn(
                "Unsupported gemini part type received",
                contentPart,
              );
            }
          }

          if (thinkingParts.length) {
            yield {
              role: "thinking",
              content: thinkingParts,
            };
          }

          const assistantMessage: AssistantChatMessage = {
            role: "assistant",
            content: textParts.length ? textParts : "",
          };
          if (toolCalls.length > 0) {
            assistantMessage.toolCalls = toolCalls;
          }
          if (textParts.length || toolCalls.length) {
            yield assistantMessage;
          }
        } else {
          // Handle the case where the expected data structure is not found
          console.warn("Unexpected response format:", data);
        }
      }
      if (foundIncomplete) {
        buffer = parts[parts.length - 1];
      } else {
        buffer = "";
      }
    }
  }

  private async *streamChatGemini(
    messages: ChatMessage[],
    signal: AbortSignal,
    options: CompletionOptions,
  ): AsyncGenerator<ChatMessage> {
    const apiURL = new URL(
      `models/${options.model}:streamGenerateContent?key=${this.apiKey}`,
      this.apiBase,
    );

    const isV1API = this.apiBase?.includes("/v1/") === true;

    // Convert chat messages to contents
    const body = this.prepareBody(messages, options, isV1API, true);

    const response = await this.fetch(apiURL, {
      method: "POST",
      body: JSON.stringify(body),
      signal,
    });
    for await (const message of this.processGeminiResponse(
      streamResponse(response),
    )) {
      yield message;
    }
  }
}

export default Gemini;
