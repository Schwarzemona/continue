// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ToolCallDelta } from "..";

export function safeParseToolCallArgs(
  toolCall: ToolCallDelta,
): Record<string, unknown> {
  // 型上は string だが、パーサ経由でオブジェクトのまま届くことがある
  const args: unknown = toolCall.function?.arguments;

  if (
    typeof args === "object" &&
    args !== null &&
    !Array.isArray(args) &&
    Object.keys(args).length > 0
  ) {
    return args as Record<string, unknown>;
  }

  try {
    const trimmed = typeof args === "string" ? args.trim() : "";
    const parsed: unknown = JSON.parse(trimmed === "" ? "{}" : trimmed);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      !Array.isArray(parsed)
    ) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch (_e) {
    //console.error(
    //  `Failed to parse tool call arguments:\nTool call: ${toolCall.function?.name + " " + toolCall.id}\nArgs:${toolCall.function?.arguments}\n`,
    //);
    return {};
  }
}

/**
 * Coerce parsed args to match the tool's input schema types.
 * JSON.parse() deeply parses all values, so string-typed parameters
 * that contain valid JSON (e.g. file content for a .json file) get
 * converted to objects. This checks the schema and re-stringifies
 * any values that should be strings.
 */
export function coerceArgsToSchema(
  args: Record<string, unknown>,
  schema?: Record<string, unknown>,
): Record<string, unknown> {
  const properties: unknown = schema?.properties;
  if (typeof properties !== "object" || properties === null) {
    return args;
  }

  const coerced: Record<string, unknown> = { ...args };
  for (const [key, value] of Object.entries(coerced)) {
    const propSchema: unknown = (properties as Record<string, unknown>)[key];
    if (typeof propSchema !== "object" || propSchema === null) {
      continue;
    }

    if (
      (propSchema as { type?: unknown }).type === "string" &&
      typeof value === "object" &&
      value !== null
    ) {
      try {
        coerced[key] = JSON.stringify(value);
      } catch {
        // leave as-is if stringify fails
      }
    }
  }

  return coerced;
}

// ツール引数はモデル由来の外部入力のため、オブジェクトでない値も受けて弾く
function hasArg(
  args: unknown,
  argName: string,
): args is Record<string, unknown> {
  return typeof args === "object" && args !== null && argName in args;
}

export function getStringArg(
  args: unknown,
  argName: string,
  allowEmpty = false,
): string {
  if (!hasArg(args, argName)) {
    throw new Error(
      `引数「${argName}」が必要です${allowEmpty ? "" : "（空欄や空白のみは不可）"}。型: string`,
    );
  }

  const value: unknown = args[argName];

  // Handle case where JSON was parsed into an object by the tool call parser.
  // If the arguments to the tool call are valid JSON (e.g. the model attempts to create a .json file)
  // the earlier call to JSON.parse() will have deeply parsed the returned arguments.
  // If that has happened, convert back to string.
  if (typeof value === "object" && value !== null) {
    try {
      return JSON.stringify(value);
    } catch (_e) {
      //Swallow this, because it might be fine later.
    }
  }

  if (typeof value !== "string") {
    throw new Error(
      `引数「${argName}」が必要です${allowEmpty ? "" : "（空欄や空白のみは不可）"}。型: string`,
    );
  }

  if (!allowEmpty && !value.trim()) {
    throw new Error(`引数「${argName}」は空欄や空白のみであってはなりません`);
  }

  return value;
}

export function getOptionalStringArg(
  args: unknown,
  argName: string,
  allowEmpty = false,
): string | undefined {
  const value =
    typeof args === "object" && args !== null
      ? (args as Record<string, unknown>)[argName]
      : undefined;
  if (typeof value === "undefined") {
    return undefined;
  }
  return getStringArg(args, argName, allowEmpty);
}

function toTrimmedStringList(value: readonly unknown[], argName: string) {
  const items = value.map((item, index) => {
    if (typeof item !== "string") {
      throw new Error(
        `引数「${argName}」の ${index + 1} 番目の要素は文字列でなければなりません（型: string[]）`,
      );
    }
    const trimmed = item.trim();
    if (!trimmed) {
      throw new Error(
        `引数「${argName}」の ${index + 1} 番目の要素は空欄や空白のみであってはなりません`,
      );
    }
    return trimmed;
  });
  return items.length > 0 ? items : undefined;
}

/**
 * 「1本の文字列」と「文字列の配列」の両方を受理する任意引数。
 *
 * tool call の引数は JSON.parse されるため、配列で渡せば配列のまま届く。
 * LLM が JSON 配列を「文字列」として渡した場合も配列へ復元する。
 * JSON として読めない値（文字クラスを含む glob `[abc]/*.ts` など）は
 * 1 本の文字列のまま返す。
 */
export function getOptionalStringOrStringArrayArg(
  args: unknown,
  argName: string,
): string | string[] | undefined {
  const value =
    typeof args === "object" && args !== null
      ? (args as Record<string, unknown>)[argName]
      : undefined;

  if (value === undefined || value === null) {
    return undefined;
  }

  if (Array.isArray(value)) {
    return toTrimmedStringList(value as readonly unknown[], argName);
  }

  if (typeof value !== "string") {
    throw new Error(
      `引数「${argName}」は文字列または文字列の配列でなければなりません`,
    );
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return toTrimmedStringList(parsed as readonly unknown[], argName);
      }
    } catch (_e) {
      // JSON 配列ではない glob 文字列なので、そのまま 1 本の値として返す
    }
  }

  return trimmed;
}

export function getNumberArg(args: unknown, argName: string): number {
  if (!hasArg(args, argName)) {
    throw new Error(`引数「${argName}」が必要です（型: number）`);
  }
  const value: unknown = args[argName];
  if (typeof value === "string") {
    const parsed = parseInt(value, 10);
    if (isNaN(parsed)) {
      throw new Error(`引数「${argName}」は有効な数値でなければなりません`);
    }
    return parsed;
  }
  if (typeof value !== "number" || isNaN(value)) {
    throw new Error(`引数「${argName}」は有効な数値でなければなりません`);
  }
  return Math.floor(value); // 行番号用に整数へ丸める（負数もサポート）
}

export function getBooleanArg(
  args: unknown,
  argName: string,
  required = false,
): boolean | undefined {
  if (!hasArg(args, argName)) {
    if (required) {
      throw new Error(`引数「${argName}」が必要です（型: boolean）`);
    } else {
      return undefined;
    }
  }
  const value: unknown = args[argName];
  if (typeof value === "string") {
    if (value.toLowerCase() === "false") {
      return false;
    }
    if (value.toLowerCase() === "true") {
      return true;
    }
  }
  if (typeof value !== "boolean") {
    throw new Error(
      `引数「${argName}」はtrueまたはfalseのブール値でなければなりません`,
    );
  }
  return value;
}
