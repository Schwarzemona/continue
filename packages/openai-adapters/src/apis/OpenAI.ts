// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { streamSse } from "@continuedev/fetch";
import { OpenAI } from "openai/index";
import type {
  ChatCompletion,
  ChatCompletionChunk,
  ChatCompletionCreateParams,
  ChatCompletionCreateParamsNonStreaming,
  ChatCompletionCreateParamsStreaming,
  Completion,
  CompletionCreateParamsNonStreaming,
  CompletionCreateParamsStreaming,
  Model,
} from "openai/resources/index";
import type {
  Response,
  ResponseCreateParamsStreaming,
  ResponseStreamEvent,
} from "openai/resources/responses/responses.js";
import type { z } from "zod";
import type { OpenAIConfigSchema } from "../types.js";
import { customFetch } from "../util.js";
import type {
  BaseLlmApi,
  CreateRerankResponse,
  FimCreateParamsStreaming,
  RerankCreateParams,
} from "./base.js";
import {
  createResponsesStreamState,
  fromResponsesChunk,
  responseToChatCompletion,
  toResponsesParams,
} from "./openaiResponses.js";

/**
 * `new OpenAI()` throws when every credential option is falsy, so a key-less
 * OpenAI-compatible local endpoint (ollama, lmstudio, llama.cpp, clawrouter)
 * needs a non-empty value here. Those servers ignore it, and `getHeaders` keeps
 * using `config.apiKey`, so this placeholder is never sent in our own requests.
 */
const PLACEHOLDER_API_KEY = "unused";

// API 応答 JSON は外部入力のため、unknown で受けて必要なフィールドだけ検証する。
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function numberOrZero(value: unknown): number {
  return typeof value === "number" && !Number.isNaN(value) ? value : 0;
}

export class OpenAIApi implements BaseLlmApi {
  openai: OpenAI;
  apiBase: string = "https://api.openai.com/v1/";

  constructor(protected config: z.infer<typeof OpenAIConfigSchema>) {
    this.apiBase = config.apiBase ?? this.apiBase;

    const timeout = config.requestOptions?.timeout;
    // Always create the original OpenAI client for fallback
    this.openai = new OpenAI({
      // openai v7 rejects an empty or missing `apiKey` at construction time.
      apiKey:
        typeof config.apiKey === "string" && config.apiKey !== ""
          ? config.apiKey
          : PLACEHOLDER_API_KEY,
      baseURL: this.apiBase,
      fetch: customFetch(config.requestOptions),
      timeout:
        typeof timeout === "number" && timeout !== 0 && !Number.isNaN(timeout)
          ? timeout
          : undefined,
    });
  }
  modifyChatBody<T extends ChatCompletionCreateParams>(body: T): T {
    // Add stream_options to include usage in streaming responses
    if (body.stream === true) {
      body.stream_options = { include_usage: true };
    }

    // DeepSeek reasoner models use max_completion_tokens instead of max_tokens
    if (
      body.max_tokens !== undefined &&
      body.max_tokens !== null &&
      body.max_tokens !== 0 &&
      !Number.isNaN(body.max_tokens) &&
      (this.apiBase.includes("api.deepseek.com") ||
        body.model.includes("deepseek-reasoner"))
    ) {
      body.max_completion_tokens = body.max_tokens;
      body.max_tokens = undefined;
    }

    // o-series models - only apply for official OpenAI API
    const isOfficialOpenAIAPI = this.apiBase === "https://api.openai.com/v1/";
    if (isOfficialOpenAIAPI) {
      if (body.model.startsWith("o") || body.model.includes("gpt-5")) {
        // a) use max_completion_tokens instead of max_tokens
        body.max_completion_tokens = body.max_tokens;
        body.max_tokens = undefined;

        // b) use "developer" message role rather than "system"
        body.messages = body.messages.map((message) => {
          if (message.role === "system") {
            return { ...message, role: "developer" as const };
          }
          return message;
        });
      }
      if (
        body.tools?.length !== undefined &&
        body.tools.length > 0 &&
        !body.model.startsWith("o3")
      ) {
        body.parallel_tool_calls = false;
      }
    }
    return body;
  }

  protected shouldUseResponsesEndpoint(): boolean {
    if (this.config.useResponsesApi === false) {
      return false;
    }
    return this.apiBase === "https://api.openai.com/v1/";
  }

  modifyCompletionBody<
    T extends
      CompletionCreateParamsNonStreaming | CompletionCreateParamsStreaming,
  >(body: T): T {
    return body;
  }

  modifyEmbedBody<T extends OpenAI.Embeddings.EmbeddingCreateParams>(
    body: T,
  ): T {
    return body;
  }

  modifyFimBody<T extends FimCreateParamsStreaming>(body: T): T {
    return body;
  }

  modifyRerankBody<T extends RerankCreateParams>(body: T): T {
    return body;
  }

  protected getHeaders(): Record<string, string> {
    return {
      "Content-Type": "application/json",
      Accept: "application/json",
      "x-api-key": this.config.apiKey ?? "",
      Authorization: `Bearer ${this.config.apiKey}`,
    };
  }

  async chatCompletionNonStream(
    body: ChatCompletionCreateParamsNonStreaming,
    signal: AbortSignal,
  ): Promise<ChatCompletion> {
    if (this.shouldUseResponsesEndpoint()) {
      const response = await this.responsesNonStream(body, signal);
      return responseToChatCompletion(response);
    }
    const response = await this.openai.chat.completions.create(
      this.modifyChatBody(body),
      {
        signal,
      },
    );
    return response;
  }

  async *chatCompletionStream(
    body: ChatCompletionCreateParamsStreaming,
    signal: AbortSignal,
  ): AsyncGenerator<ChatCompletionChunk, void, unknown> {
    if (this.shouldUseResponsesEndpoint()) {
      for await (const chunk of this.responsesStream(body, signal)) {
        yield chunk;
      }
      return;
    }
    const response = await this.openai.chat.completions.create(
      this.modifyChatBody(body),
      {
        signal,
      },
    );
    let lastChunkWithUsage: ChatCompletionChunk | undefined;
    for await (const result of response) {
      // Check if this chunk contains usage information
      if (result.usage) {
        // Store it to emit after all content chunks
        lastChunkWithUsage = result;
      } else {
        yield result;
      }
    }
    // Emit the usage chunk at the end if we have one
    if (lastChunkWithUsage) {
      yield lastChunkWithUsage;
    }
  }
  async completionNonStream(
    body: CompletionCreateParamsNonStreaming,
    signal: AbortSignal,
  ): Promise<Completion> {
    const response = await this.openai.completions.create(
      this.modifyCompletionBody(body),
      { signal },
    );
    return response;
  }
  async *completionStream(
    body: CompletionCreateParamsStreaming,
    signal: AbortSignal,
  ): AsyncGenerator<Completion, void, unknown> {
    const response = await this.openai.completions.create(
      this.modifyCompletionBody(body),
      { signal },
    );
    for await (const result of response) {
      yield result;
    }
  }
  async *fimStream(
    body: FimCreateParamsStreaming,
    signal: AbortSignal,
  ): AsyncGenerator<ChatCompletionChunk, void, unknown> {
    const endpoint = new URL("fim/completions", this.apiBase);
    const modifiedBody = this.modifyFimBody(body);
    const resp = await customFetch(this.config.requestOptions)(endpoint, {
      method: "POST",
      body: JSON.stringify({
        model: modifiedBody.model,
        prompt: modifiedBody.prompt,
        suffix: modifiedBody.suffix,
        max_tokens: modifiedBody.max_tokens,
        max_completion_tokens: (
          modifiedBody as FimCreateParamsStreaming & {
            max_completion_tokens?: number;
          }
        ).max_completion_tokens,
        temperature: modifiedBody.temperature,
        top_p: modifiedBody.top_p,
        frequency_penalty: modifiedBody.frequency_penalty,
        presence_penalty: modifiedBody.presence_penalty,
        stop: modifiedBody.stop,
        stream: true,
      }),
      headers: this.getHeaders(),
      signal,
    });
    for await (const chunk of streamSse(resp)) {
      // FIM の SSE ペイロードはサーバー応答由来のため、choices の有無を
      // 検証してからチャンクとして渡す。
      const chunkRecord: unknown = chunk;
      if (
        isRecord(chunkRecord) &&
        Array.isArray(chunkRecord.choices) &&
        chunkRecord.choices.length > 0
      ) {
        yield chunkRecord as unknown as ChatCompletionChunk;
      }
    }
  }

  async embed(
    body: OpenAI.Embeddings.EmbeddingCreateParams,
  ): Promise<OpenAI.Embeddings.CreateEmbeddingResponse> {
    const response = await this.openai.embeddings.create(
      this.modifyEmbedBody(body),
    );
    return response;
  }

  async rerank(body: RerankCreateParams): Promise<CreateRerankResponse> {
    const endpoint = new URL("rerank", this.apiBase);
    const modifiedBody = this.modifyRerankBody(body);
    const response = await customFetch(this.config.requestOptions)(endpoint, {
      method: "POST",
      body: JSON.stringify(modifiedBody),
      headers: this.getHeaders(),
    });
    const data: unknown = await response.json();
    const dataRecord: Record<string, unknown> = isRecord(data) ? data : {};
    const dataField: unknown = dataRecord.data;
    if (!Array.isArray(dataField)) {
      throw new Error("rerank 応答に data 配列がありません");
    }
    const usageField: unknown = dataRecord.usage;
    return {
      object: "list",
      data: dataField.filter(isRecord).map((item) => ({
        relevance_score: numberOrZero(item.relevance_score),
        index: numberOrZero(item.index),
      })),
      model:
        typeof dataRecord.model === "string"
          ? dataRecord.model
          : modifiedBody.model,
      usage: {
        total_tokens: isRecord(usageField)
          ? numberOrZero(usageField.total_tokens)
          : 0,
      },
    };
  }

  async list(): Promise<Model[]> {
    return (await this.openai.models.list()).data;
  }

  async responsesNonStream(
    body: ChatCompletionCreateParamsNonStreaming,
    signal: AbortSignal,
  ): Promise<Response> {
    const params = toResponsesParams({
      ...(body as ChatCompletionCreateParams),
      stream: false,
    });
    return (await this.openai.responses.create(params, {
      signal,
    })) as Response;
  }

  async *responsesStream(
    body: ChatCompletionCreateParamsStreaming,
    signal: AbortSignal,
  ): AsyncGenerator<ChatCompletionChunk> {
    const params = toResponsesParams({
      ...(body as ChatCompletionCreateParams),
      stream: true,
    });

    const state = createResponsesStreamState({
      model: body.model,
    });

    const stream = this.openai.responses.stream(
      params as ResponseCreateParamsStreaming,
      {
        signal,
      },
    );

    for await (const event of stream as AsyncIterable<ResponseStreamEvent>) {
      const chunk = fromResponsesChunk(state, event);
      if (chunk) {
        yield chunk;
      }
    }
  }
}
