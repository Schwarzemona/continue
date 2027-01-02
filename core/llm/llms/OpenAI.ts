// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  ChatCompletionCreateParams,
  ChatCompletionMessageParam,
} from "openai/resources/index";

import { streamSse } from "@continuedev/fetch";
import type {
  ResponseCreateParamsBase,
  Tool as ResponsesTool,
} from "openai/resources/responses/responses.mjs";
import type {
  ChatMessage,
  CompletionOptions,
  LLMOptions,
  Tool,
} from "../../index.js";
import { renderChatMessage, stripImages } from "../../util/messageContent.js";
import { BaseLLM } from "../index.js";
import type { LlmApiRequestType } from "../openaiTypeConverters.js";
import {
  fromChatCompletionChunk,
  fromResponsesChunk,
  toChatBody,
  toResponsesInput,
} from "../openaiTypeConverters.js";
import { resolveReasoningEffort } from "../reasoningEfforts.js";

const NON_CHAT_MODELS = [
  "text-davinci-002",
  "text-davinci-003",
  "code-davinci-002",
  "text-ada-001",
  "text-babbage-001",
  "text-curie-001",
  "davinci",
  "curie",
  "babbage",
  "ada",
];

function isChatOnlyModel(model: string): boolean {
  // gpt and o-series models
  return model.startsWith("gpt") || model.startsWith("o");
}

const formatMessageForO1OrGpt5 = (messages: ChatCompletionMessageParam[]) => {
  return messages.map((message) => {
    if (message.role === "system") {
      return {
        ...message,
        role: "developer" as const,
      };
    }

    return message;
  });
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * 非ストリーム応答の message を ChatMessage へ変換する。
 * API の tool_calls は ChatMessage の toolCalls と名前が異なるため付け替える。
 */
function chatMessageFromApiMessage(message: unknown): ChatMessage | undefined {
  if (!isRecord(message)) {
    return undefined;
  }
  const content = typeof message.content === "string" ? message.content : "";
  const toolCalls = Array.isArray(message.tool_calls)
    ? (message.tool_calls as unknown[]).flatMap((toolCall) => {
        if (!isRecord(toolCall) || !isRecord(toolCall.function)) {
          return [];
        }
        const name = toolCall.function.name;
        const args = toolCall.function.arguments;
        if (typeof name !== "string") {
          return [];
        }
        return [
          {
            id: typeof toolCall.id === "string" ? toolCall.id : undefined,
            type: "function" as const,
            function: {
              name,
              arguments: typeof args === "string" ? args : undefined,
            },
          },
        ];
      })
    : [];
  return {
    role: "assistant",
    content,
    ...(toolCalls.length > 0 ? { toolCalls } : {}),
  };
}

class OpenAI extends BaseLLM {
  public useLegacyCompletionsEndpoint: boolean | undefined = undefined;

  constructor(options: LLMOptions) {
    super(options);
    this.useLegacyCompletionsEndpoint = options.useLegacyCompletionsEndpoint;
    this.apiVersion = options.apiVersion ?? "2023-07-01-preview";
  }

  static providerName = "openai";
  static defaultOptions: Partial<LLMOptions> | undefined = {
    apiBase: "https://api.openai.com/v1/",
    maxEmbeddingBatchSize: 128,
  };

  protected useOpenAIAdapterFor: (LlmApiRequestType | "*")[] = [
    "chat",
    "embed",
    "list",
    "rerank",
    "streamChat",
    "streamFim",
  ];

  protected _convertModelName(model: string): string {
    return model;
  }

  public isOSeriesOrGpt5PlusModel(model?: string): boolean {
    return (
      model !== undefined &&
      model !== "" &&
      (/^o[0-9]+/.exec(model) !== null || /gpt-[5-9]/.exec(model) !== null)
    );
  }

  protected supportsPrediction(model: string): boolean {
    const SUPPORTED_MODELS = [
      "gpt-4o-mini",
      "gpt-4o",
      "mistral-large",
      "Fast-Apply",
    ];
    return SUPPORTED_MODELS.some((m) => model.includes(m));
  }

  private convertTool(tool: Tool): {
    type: string;
    function: Record<string, unknown>;
  } {
    return {
      type: tool.type,
      function: {
        name: tool.function.name,
        description: tool.function.description,
        parameters: tool.function.parameters,
        strict: tool.function.strict,
      },
    };
  }

  protected extraBodyProperties(): Record<string, unknown> {
    return {};
  }

  protected getMaxStopWords(): number {
    // _getEndpoint と同じ契約。apiBase 未設定では URL を構築できないため、
    // `new URL(undefined)` の TypeError ではなく設定を求めるエラーを投げる。
    if (this.apiBase === undefined || this.apiBase === "") {
      throw new Error(
        "API ベース URL が指定されていません。config.yaml の 'apiBase' オプションを設定してください",
      );
    }
    const url = new URL(this.apiBase);

    if (this.maxStopWords !== undefined) {
      return this.maxStopWords;
    } else if (url.host === "api.deepseek.com") {
      return 16;
    } else if (
      url.port === "1337" ||
      url.host === "api.openai.com" ||
      url.host === "api.groq.com" ||
      this.apiType === "azure"
    ) {
      return 4;
    }
    return Infinity;
  }

  protected _convertArgs(
    options: CompletionOptions,
    messages: ChatMessage[],
  ): ChatCompletionCreateParams {
    const finalOptions = toChatBody(messages, options, {
      includeReasoningField: this.supportsReasoningField,
      includeReasoningDetailsField: this.supportsReasoningDetailsField,
      includeReasoningContentField: this.supportsReasoningContentField,
    });

    const reasoningEffort = resolveReasoningEffort(options);
    if (reasoningEffort) {
      // SDK の union よりフォーク側の強度が広いためこの位置で絞る
      finalOptions.reasoning_effort = reasoningEffort;
    }

    finalOptions.stop = options.stop?.slice(0, this.getMaxStopWords());

    // OpenAI o1-preview and o1-mini or o3-mini:
    if (this.isOSeriesOrGpt5PlusModel(options.model)) {
      // a) use max_completion_tokens instead of max_tokens
      finalOptions.max_completion_tokens = options.maxTokens;
      finalOptions.max_tokens = undefined;

      // b) don't support system message
      finalOptions.messages = formatMessageForO1OrGpt5(finalOptions.messages);
    }

    if (options.model === "o1") {
      finalOptions.stream = false;
    }

    if (options.prediction && this.supportsPrediction(options.model)) {
      if (
        finalOptions.presence_penalty !== undefined &&
        finalOptions.presence_penalty !== null &&
        finalOptions.presence_penalty !== 0 &&
        !Number.isNaN(finalOptions.presence_penalty)
      ) {
        // prediction doesn't support > 0
        finalOptions.presence_penalty = undefined;
      }
      if (
        finalOptions.frequency_penalty !== undefined &&
        finalOptions.frequency_penalty !== null &&
        finalOptions.frequency_penalty !== 0 &&
        !Number.isNaN(finalOptions.frequency_penalty)
      ) {
        // prediction doesn't support > 0
        finalOptions.frequency_penalty = undefined;
      }
      finalOptions.max_completion_tokens = undefined;

      finalOptions.prediction = options.prediction;
    } else {
      finalOptions.prediction = undefined;
    }

    return finalOptions;
  }

  protected _convertArgsResponses(
    options: CompletionOptions,
    messages: ChatMessage[],
  ): ResponseCreateParamsBase {
    // Specialized conversion for Responses API (strongly typed body)
    const model = options.model;

    const input = toResponsesInput(messages);

    const body: ResponseCreateParamsBase = {
      model,
      input,
      temperature: options.temperature ?? null,
      top_p: options.topP ?? null,
      reasoning: {
        effort: resolveReasoningEffort(options) ?? "medium",
        summary: "auto",
      },
      include: ["reasoning.encrypted_content"],
    };

    // Tools support for Responses API (schema differs from Chat Completions)
    if (options.tools !== undefined && options.tools.length > 0) {
      body.tools = options.tools
        // 型上 type は "function" 固定だが、設定由来で欠ける場合に備える
        .filter((t) => {
          const type: unknown = t.type;
          return type === undefined || type === "function";
        })
        .map(
          (t) =>
            ({
              type: "function",
              name: t.function.name,
              description: t.function.description ?? undefined,
              parameters: t.function.parameters ?? undefined,
              strict: t.function.strict ?? undefined,
            }) as ResponsesTool,
        );
    }
    if (options.toolChoice) {
      body.tool_choice = {
        type: "function",
        name: options.toolChoice.function.name,
      };
    }

    if (typeof options.maxTokens === "number") {
      body.max_output_tokens = options.maxTokens;
    }

    if (model === "o1") {
      body.stream = false;
    }

    return body;
  }

  protected _getHeaders() {
    return {
      "Content-Type": "application/json",
      ...(this.apiKey !== undefined && this.apiKey !== ""
        ? { Authorization: `Bearer ${this.apiKey}` }
        : {}),
      "api-key": this.apiKey ?? "", // For Azure
    };
  }

  protected async _complete(
    prompt: string,
    signal: AbortSignal,
    options: CompletionOptions,
  ): Promise<string> {
    let completion = "";
    for await (const chunk of this._streamChat(
      [{ role: "user", content: prompt }],
      signal,
      options,
    )) {
      completion += stripImages(chunk.content);
    }

    return completion;
  }

  protected _getEndpoint(
    endpoint: "chat/completions" | "completions" | "models" | "responses",
  ) {
    if (this.apiBase === undefined || this.apiBase === "") {
      throw new Error(
        "API ベース URL が指定されていません。config.yaml の 'apiBase' オプションを設定してください",
      );
    }

    if (this.apiType?.includes("azure") === true) {
      // Default is `azure-openai`, but previously was `azure`
      const isAzureOpenAI =
        this.apiType === "azure-openai" || this.apiType === "azure";

      const path = isAzureOpenAI
        ? `openai/deployments/${this.deployment}/${endpoint}`
        : endpoint;

      const version =
        this.apiVersion !== undefined && this.apiVersion !== ""
          ? `?api-version=${this.apiVersion}`
          : "";
      return new URL(`${path}${version}`, this.apiBase);
    }

    return new URL(endpoint, this.apiBase);
  }

  protected async *_streamComplete(
    prompt: string,
    signal: AbortSignal,
    options: CompletionOptions,
  ): AsyncGenerator<string> {
    for await (const chunk of this._streamChat(
      [{ role: "user", content: prompt }],
      signal,
      options,
    )) {
      yield renderChatMessage(chunk);
    }
  }

  protected modifyChatBody(
    body: ChatCompletionCreateParams,
  ): ChatCompletionCreateParams {
    body.stop = body.stop?.slice(0, this.getMaxStopWords());

    // OpenAI o1-preview and o1-mini or o3-mini:
    if (this.isOSeriesOrGpt5PlusModel(body.model)) {
      // a) use max_completion_tokens instead of max_tokens
      body.max_completion_tokens = body.max_tokens;
      body.max_tokens = undefined;

      // b) don't support system message
      body.messages = formatMessageForO1OrGpt5(body.messages);
    }

    if (body.model === "o1") {
      // o1 doesn't support streaming
      body.stream = false;
    }

    if (body.prediction && this.supportsPrediction(body.model)) {
      if (
        body.presence_penalty !== undefined &&
        body.presence_penalty !== null &&
        body.presence_penalty !== 0 &&
        !Number.isNaN(body.presence_penalty)
      ) {
        // prediction doesn't support > 0
        body.presence_penalty = undefined;
      }
      if (
        body.frequency_penalty !== undefined &&
        body.frequency_penalty !== null &&
        body.frequency_penalty !== 0 &&
        !Number.isNaN(body.frequency_penalty)
      ) {
        // prediction doesn't support > 0
        body.frequency_penalty = undefined;
      }
      body.max_completion_tokens = undefined;
    }

    return body;
  }

  protected async *_legacystreamComplete(
    prompt: string,
    signal: AbortSignal,
    options: CompletionOptions,
  ): AsyncGenerator<string> {
    // legacy completions では messages を送らず prompt を送る
    const { messages: _messages, ...args } = this._convertArgs(options, []);

    const response = await this.fetch(this._getEndpoint("completions"), {
      method: "POST",
      headers: this._getHeaders(),
      body: JSON.stringify({
        ...args,
        prompt,
        stream: true,
        ...this.extraBodyProperties(),
      }),
      signal,
    });

    for await (const value of streamSse(response)) {
      // SSE イベントは API 応答のため形が保証されない。unknown で検証する
      const event: unknown = value;
      const choices =
        typeof event === "object" && event !== null
          ? (event as { choices?: unknown }).choices
          : undefined;
      const firstChoice: unknown = Array.isArray(choices)
        ? choices[0]
        : undefined;
      const text =
        typeof firstChoice === "object" && firstChoice !== null
          ? (firstChoice as { text?: unknown }).text
          : undefined;
      const finishReason =
        typeof event === "object" && event !== null
          ? (event as { finish_reason?: unknown }).finish_reason
          : undefined;
      if (typeof text === "string" && text !== "" && finishReason !== "eos") {
        yield text;
      }
    }
  }

  protected async *_streamChat(
    messages: ChatMessage[],
    signal: AbortSignal,
    options: CompletionOptions,
  ): AsyncGenerator<ChatMessage> {
    if (
      !isChatOnlyModel(options.model) &&
      this.supportsCompletions() &&
      (NON_CHAT_MODELS.includes(options.model) ||
        this.useLegacyCompletionsEndpoint === true ||
        options.raw === true)
    ) {
      for await (const content of this._legacystreamComplete(
        renderChatMessage(messages[messages.length - 1]),
        signal,
        options,
      )) {
        yield {
          role: "assistant",
          content,
        };
      }
      return;
    }

    const body = this._convertArgs(options, messages);

    const response = await this.fetch(this._getEndpoint("chat/completions"), {
      method: "POST",
      headers: this._getHeaders(),
      body: JSON.stringify({
        ...body,
        ...this.extraBodyProperties(),
      }),
      signal,
    });

    // Handle non-streaming response
    if (body.stream === false) {
      if (response.status === 499) {
        return; // Aborted by user
      }
      const data: unknown = await response.json();
      const choices =
        isRecord(data) && Array.isArray(data.choices) ? data.choices : [];
      const firstChoice: unknown = choices[0];
      const message = chatMessageFromApiMessage(
        isRecord(firstChoice) ? firstChoice.message : undefined,
      );
      if (message) {
        yield message;
      }
      return;
    }

    for await (const sseValue of streamSse(response)) {
      const value: unknown = sseValue;
      const chunk = fromChatCompletionChunk(value);
      if (chunk) {
        yield chunk;
      }
    }
  }

  // Minimal draft: Responses API support for select models
  protected async *_streamResponses(
    messages: ChatMessage[],
    signal: AbortSignal,
    options: CompletionOptions,
  ): AsyncGenerator<ChatMessage> {
    if (!this.isOSeriesOrGpt5PlusModel(options.model)) {
      return;
    }

    const body = this._convertArgsResponses(options, messages);

    // o1 does not support streaming
    if (body.model === "o1") {
      const res = await this._responses(messages, signal, options);
      if (Array.isArray(res)) {
        for (const m of res) {
          yield m;
        }
      } else {
        yield res;
      }
      return;
    }

    const response = await this.fetch(this._getEndpoint("responses"), {
      method: "POST",
      headers: this._getHeaders(),
      body: JSON.stringify({
        ...body,
        stream: true,
        ...this.extraBodyProperties(),
      }),
      signal,
    });

    for await (const sseEvent of streamSse(response)) {
      const evt: unknown = sseEvent;
      try {
        const msg = fromResponsesChunk(evt);
        if (Array.isArray(msg)) {
          for (const m of msg) {
            yield m;
          }
        } else if (msg !== undefined) {
          yield msg;
        }
      } catch {
        // ignore malformed chunks
      }
    }
  }

  protected async _responses(
    messages: ChatMessage[],
    signal: AbortSignal,
    options: CompletionOptions,
  ): Promise<ChatMessage | ChatMessage[]> {
    if (!this.isOSeriesOrGpt5PlusModel(options.model)) {
      // Minimal draft: only handle supported models for now
      return { role: "assistant", content: "" };
    }

    const body = this._convertArgsResponses(options, messages);

    const response = await this.fetch(this._getEndpoint("responses"), {
      method: "POST",
      headers: this._getHeaders(),
      body: JSON.stringify({
        ...body,
        stream: false,
        ...this.extraBodyProperties(),
      }),
      signal,
    });

    if (response.status === 499) {
      return { role: "assistant", content: "" };
    }

    const data: unknown = await response.json().catch(() => ({}));
    const msg = fromResponsesChunk(data);
    if (msg) return msg;
    return { role: "assistant", content: "" };
  }

  protected async *_streamFim(
    prefix: string,
    suffix: string,
    signal: AbortSignal,
    options: CompletionOptions,
  ): AsyncGenerator<string> {
    const endpoint = new URL("fim/completions", this.apiBase);
    const resp = await this.fetch(endpoint, {
      method: "POST",
      body: JSON.stringify({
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
        ...this.extraBodyProperties(),
      }),
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "x-api-key": this.apiKey ?? "",
        Authorization: `Bearer ${this.apiKey}`,
      },
      signal,
    });
    for await (const sseChunk of streamSse(resp)) {
      const chunk: unknown = sseChunk;
      // SSE イベントは API 応答のため形が保証されない。unknown で検証する
      const choices =
        isRecord(chunk) && Array.isArray(chunk.choices) ? chunk.choices : [];
      const firstChoice: unknown = choices[0];
      const delta = isRecord(firstChoice) ? firstChoice.delta : undefined;
      const content = isRecord(delta) ? delta.content : undefined;
      if (typeof content === "string") {
        yield content;
      }
    }
  }

  async listModels(): Promise<string[]> {
    const response = await this.fetch(this._getEndpoint("models"), {
      method: "GET",
      headers: this._getHeaders(),
    });

    const data: unknown = await response.json();
    const models: unknown[] = Array.isArray(data)
      ? data
      : isRecord(data) && Array.isArray(data.data)
        ? data.data
        : [];
    return models.flatMap((m) =>
      isRecord(m) && typeof m.id === "string" ? [m.id] : [],
    );
  }

  private _getEmbedEndpoint() {
    if (this.apiBase === undefined || this.apiBase === "") {
      throw new Error(
        "API ベース URL が指定されていません。config.yaml の 'apiBase' オプションを設定してください",
      );
    }

    if (this.apiType === "azure") {
      return new URL(
        `openai/deployments/${this.deployment}/embeddings?api-version=${this.apiVersion}`,
        this.apiBase,
      );
    }
    return new URL("embeddings", this.apiBase);
  }

  protected async _embed(chunks: string[]): Promise<number[][]> {
    const resp = await this.fetch(this._getEmbedEndpoint(), {
      method: "POST",
      body: JSON.stringify({
        input: chunks,
        model: this.model,
        ...this.extraBodyProperties(),
      }),
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        "api-key": this.apiKey ?? "", // For Azure
      },
    });

    if (!resp.ok) {
      throw new Error(await resp.text());
    }

    const data: unknown = await resp.json();
    if (!isRecord(data) || !Array.isArray(data.data)) {
      throw new Error("埋め込み API 応答に data 配列が含まれていません");
    }
    return (data.data as unknown[]).map((result) => {
      const embedding = isRecord(result) ? result.embedding : undefined;
      if (
        !Array.isArray(embedding) ||
        !embedding.every((value) => typeof value === "number")
      ) {
        throw new Error(
          "埋め込み API 応答の embedding が数値配列ではありません",
        );
      }
      return embedding;
    });
  }
}

export default OpenAI;
