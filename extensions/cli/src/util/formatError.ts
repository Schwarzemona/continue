// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
/**
 * 外部入力のエラー値について、従来の truthiness 判定をそのまま保つ
 */
function hasTruthyValue(value: unknown): boolean {
  return Boolean(value);
}

/**
 * エラー値として渡されたオブジェクトをレコードとして読むためのガード。
 * 配列にプロパティが付いたエラー値も従来どおり読めるよう、配列も含める。
 */
function isErrorRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * JSON.stringify は toJSON 次第で undefined を返し得るため、
 * lib 型（string）より広げて返す。
 */
export function stringifyJson(value: unknown): string | undefined {
  return JSON.stringify(value);
}

/**
 * Safely formats an error object into a readable string
 */
export function formatError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "string") {
    return error;
  }

  if (isErrorRecord(error)) {
    // Try to extract common error properties
    if (hasTruthyValue(error.message)) {
      // message が文字列でない場合は、その値自体を整形し直す
      // （従来は非文字列をそのまま返し、string 型が嘘になっていた）
      return formatError(error.message);
    }
    if (hasTruthyValue(error.error)) {
      return formatError(error.error);
    }
    if (hasTruthyValue(error.details)) {
      return formatError(error.details);
    }
    if (hasTruthyValue(error.description)) {
      return formatError(error.description);
    }

    // For API errors, try to extract meaningful info
    const nestedMessage = isErrorRecord(error.error)
      ? error.error.message
      : undefined;
    if (hasTruthyValue(error.status) && hasTruthyValue(nestedMessage)) {
      return `HTTP ${String(error.status)}: ${formatError(nestedMessage)}`;
    }

    // For network errors
    if (hasTruthyValue(error.code) && hasTruthyValue(error.syscall)) {
      return `Network error: ${String(error.code)} in ${String(error.syscall)}`;
    }

    // For errors with an errors array
    if (Array.isArray(error.errors)) {
      return error.errors.join(", ");
    }

    // Try to JSON stringify if possible
    try {
      // toJSON が undefined を返す場合は文字列化できないため代替表記にする
      const stringified = stringifyJson(error);
      return (
        stringified ??
        `An error occurred: ${Object.prototype.toString.call(error)}`
      );
    } catch {
      // If JSON.stringify fails, return a generic message
      return `An error occurred: ${Object.prototype.toString.call(error)}`;
    }
  }

  return String(error);
}

// Anthropic errors are stringfied JSON objects, format them to be more user friendly
export function formatAnthropicError(error: unknown): string {
  const prefix = "Anthropic:";

  if (error instanceof Error) {
    if (
      error.message.includes("authentication_error") &&
      error.message.includes("invalid x-api-key")
    ) {
      return `${prefix} Invalid API key`;
    }

    return `${prefix} ${error.message}`;
  }

  return `${prefix} ${String(error)}`;
}
