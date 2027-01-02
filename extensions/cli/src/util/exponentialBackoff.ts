// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { BaseLlmApi } from "@continuedev/openai-adapters";
import { isRecord } from "core/context/unknownValue.js";
import type { ChatCompletionCreateParamsStreaming } from "openai/resources.mjs";

const RESPONSES_MODEL_REGEX = /^(?:gpt-5|gpt-5-codex|o[0-9])/i;

import { error, warn } from "../logging.js";

import { formatError } from "./formatError.js";
import { logger } from "./logger.js";

export interface ExponentialBackoffOptions {
  /** Maximum number of retry attempts */
  maxRetries?: number;
  /** Initial delay in milliseconds */
  initialDelay?: number;
  /** Maximum delay in milliseconds */
  maxDelay?: number;
  /** Multiplier for exponential backoff */
  backoffMultiplier?: number;
  /** Jitter factor to add randomness */
  jitter?: boolean;
  /** Number of retries to hide from logging */
  hiddenRetries?: number;
}

const DEFAULT_OPTIONS: Required<ExponentialBackoffOptions> = {
  maxRetries: 10,
  initialDelay: 1000,
  maxDelay: 30000,
  backoffMultiplier: 1.6,
  jitter: true,
  hiddenRetries: 2,
};

/**
 * Checks if the error is a network-related error
 */
function isNetworkError(err: unknown): boolean {
  const networkCodes = [
    "ECONNRESET",
    "ENOTFOUND",
    "ETIMEDOUT",
    "EPIPE",
    "ECONNREFUSED",
  ];
  // null 等の非オブジェクトが throw されても判定自体で例外にしない
  return (
    isRecord(err) &&
    typeof err.code === "string" &&
    networkCodes.includes(err.code)
  );
}

/**
 * Checks if the HTTP status code is retryable
 */
function isRetryableHttpStatus(status: number): boolean {
  // 429 (Too Many Requests), 502 (Bad Gateway), 503 (Service Unavailable), 504 (Gateway Timeout)
  return status === 429 || status === 502 || status === 503 || status === 504;
}

/**
 * Checks if the error type indicates a server issue
 */
function isServerError(err: unknown): boolean {
  return (
    isRecord(err) &&
    (err.type === "server_error" || err.type === "rate_limit_exceeded")
  );
}

/**
 * Checks if the error message indicates a connection issue
 */
function isConnectionError(errorMessage: string): boolean {
  const connectionErrorPatterns = [
    "premature close",
    "premature end",
    "connection reset",
    "socket hang up",
    "aborted",
    "overloaded",
  ];

  return connectionErrorPatterns.some((pattern) =>
    errorMessage.includes(pattern),
  );
}

/**
 * Checks if the error indicates a context length issue (non-retryable)
 */
export function isContextLengthError(err: unknown): boolean {
  if (!(err instanceof Error)) {
    return false;
  }
  const errorMessage = err.message.toLowerCase();

  if (errorMessage.includes("invalid_request_error")) {
    if (errorMessage.includes("context")) {
      return true;
    }
  }

  const contextLengthPatterns = [
    // Anthropic Claude
    "input length and max_tokens exceed context limit",
    "decrease input length or max_tokens",
    // OpenAI
    "maximum context length",
    "reduce the length of the messages",
    // Mistral
    "tokens in the prompt exceeds",
    "use a shorter prompt",
    // Generic patterns
    "context_length_exceeded",
  ];

  return contextLengthPatterns.some((pattern) =>
    errorMessage.includes(pattern),
  );
}

/**
 * Determines if an error is retryable based on the error type and status code
 */
function isRetryableError(err: unknown): boolean {
  // Context length errors are never retryable - they need user intervention
  if (isContextLengthError(err)) {
    return false;
  }

  // Network errors are retryable
  if (isNetworkError(err)) {
    return true;
  }

  // HTTP status codes that are retryable
  const status: unknown = isRecord(err) ? err.status : undefined;
  if (
    typeof status === "number" &&
    status !== 0 &&
    !Number.isNaN(status) &&
    isRetryableHttpStatus(status)
  ) {
    return true;
  }

  // OpenAI/API specific errors
  if (isServerError(err)) {
    return true;
  }

  // Check for connection issues by message content
  // message が文字列でないエラー値では従来例外になっていたため、文字列だけを見る
  const rawMessage: unknown = isRecord(err) ? err.message : undefined;
  const errorMessage =
    typeof rawMessage === "string" ? rawMessage.toLowerCase() : undefined;
  if (
    typeof errorMessage === "string" &&
    errorMessage !== "" &&
    isConnectionError(errorMessage)
  ) {
    return true;
  }

  return false;
}

/**
 * Calculates the delay for the next retry attempt
 */
function isResponsesModel(model: string): boolean {
  return !!model && RESPONSES_MODEL_REGEX.test(model);
}

function calculateDelay(
  attempt: number,
  options: Required<ExponentialBackoffOptions>,
): number {
  const baseDelay =
    options.initialDelay * Math.pow(options.backoffMultiplier, attempt);
  const cappedDelay = Math.min(baseDelay, options.maxDelay);

  if (options.jitter) {
    // Add jitter: randomize between 50% and 100% of the calculated delay
    return Math.floor(cappedDelay * (0.5 + Math.random() * 0.5));
  }

  return cappedDelay;
}

/**
 * Wrapper around llmApi.chatCompletionStream with exponential backoff retry logic
 */
export async function chatCompletionStreamWithBackoff(
  llmApi: BaseLlmApi,
  params: ChatCompletionCreateParamsStreaming,
  abortSignal: AbortSignal,
  options: ExponentialBackoffOptions = {},
): Promise<AsyncGenerator<any>> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  let lastError: unknown;

  for (let attempt = 0; attempt <= opts.maxRetries; attempt++) {
    try {
      // Check if we should abort before making the request
      if (abortSignal.aborted) {
        throw new Error("Request aborted");
      }

      if (
        typeof llmApi.responsesStream === "function" &&
        isResponsesModel(params.model)
      ) {
        return llmApi.responsesStream(params, abortSignal);
      }

      return llmApi.chatCompletionStream(params, abortSignal);
    } catch (err) {
      lastError = err;

      // Don't retry if the request was aborted
      if (abortSignal.aborted) {
        throw err;
      }

      // Don't retry on the last attempt
      if (attempt === opts.maxRetries) {
        break;
      }

      // Only retry if the error is retryable
      if (!isRetryableError(err)) {
        // Log full error details for non-retryable errors
        const errRecord = isRecord(err) ? err : {};
        logger.error("Non-retryable LLM API error", err, {
          status: errRecord.status,
          statusText: errRecord.statusText,
          message: errRecord.message,
          error: errRecord.error,
          model: params.model,
        });
        throw err;
      }

      const delay = calculateDelay(attempt, opts);

      // Only log retry attempts after the first hiddenRetries attempts
      if (attempt >= opts.hiddenRetries) {
        warn(
          `Retrying LLM API call (attempt ${attempt + 1 - opts.hiddenRetries}/${
            opts.maxRetries + 1 - opts.hiddenRetries
          }) after ${delay}ms delay. Error: ${formatError(err)}`,
        );
      }

      // Wait before retrying
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  // If we get here, all retries failed
  error(
    `LLM API call failed after ${opts.maxRetries + 1} attempts. Last error: ${formatError(
      lastError,
    )}`,
  );
  throw lastError;
}

/**
 * Wraps an async generator with exponential backoff retry logic.
 * If the generator throws an error during iteration, it will retry the entire generator.
 */
export async function* withExponentialBackoff<T>(
  generatorFactory: (
    retryAbortSignal: AbortSignal,
  ) => Promise<AsyncGenerator<T>>,
  abortSignal: AbortSignal,
  options: ExponentialBackoffOptions = {},
): AsyncGenerator<T> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  let lastError: unknown;

  for (let attempt = 0; attempt <= opts.maxRetries; attempt++) {
    // Create a new AbortController for this retry attempt
    // This prevents accumulating listeners on the original signal
    const retryAbortController = new AbortController();

    // Forward abort from the original signal to the retry signal
    const abortListener = () => {
      retryAbortController.abort();
    };

    if (abortSignal.aborted) {
      retryAbortController.abort();
    } else if (typeof abortSignal.addEventListener === "function") {
      abortSignal.addEventListener("abort", abortListener);
    }

    try {
      // Check if we should abort before creating the generator
      if (abortSignal.aborted) {
        throw new Error("Request aborted");
      }

      const generator = await generatorFactory(retryAbortController.signal);

      // Iterate through the generator and yield each value
      for await (const chunk of generator) {
        // Check abort signal during iteration
        // aborted は反復中に変わり得るため、絞り込み済みの型ではなく
        // boolean として読み直す
        const aborted: unknown = abortSignal.aborted;
        if (aborted === true) {
          throw new Error("Request aborted");
        }

        yield chunk;
      }

      // Clean up the abort listener since we succeeded
      if (typeof abortSignal.removeEventListener === "function") {
        abortSignal.removeEventListener("abort", abortListener);
      }

      // If we successfully completed the generator, we're done
      return;
    } catch (err) {
      lastError = err;

      // Clean up the abort listener
      if (typeof abortSignal.removeEventListener === "function") {
        abortSignal.removeEventListener("abort", abortListener);
      }

      // Don't retry if the request was aborted
      if (abortSignal.aborted) {
        throw err;
      }

      // Don't retry on the last attempt
      if (attempt === opts.maxRetries) {
        break;
      }

      // Only retry if the error is retryable
      if (!isRetryableError(err)) {
        throw err;
      }

      const delay = calculateDelay(attempt, opts);
      logger.debug("Retry attempt", {
        attempt,
        delay,
        error: formatError(err),
      });

      // Only log retry attempts after the first opts.hiddenRetries attempts
      if (attempt >= opts.hiddenRetries) {
        warn(
          `Retrying request (${attempt + 1 - opts.hiddenRetries}/${
            opts.maxRetries + 1 - opts.hiddenRetries
          }). Error: ${formatError(err)}`,
        );
      }

      // Wait before retrying
      logger.debug("Waiting before retry", { delayMs: delay });
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  // If we get here, all retries failed
  error(
    `Failed after ${opts.maxRetries + 1} attempts. Last error: ${formatError(
      lastError,
    )}`,
  );
  throw lastError;
}
