// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ToolCallDelta } from "..";

export function safeParseToolCallArgs(
  toolCall: ToolCallDelta,
): Record<string, unknown> {
  const args = toolCall.function?.arguments;

  if (
    args &&
    typeof args === "object" &&
    !Array.isArray(args) &&
    Object.keys(args).length > 0
  ) {
    return args;
  }

  try {
    return JSON.parse(toolCall.function?.arguments?.trim() || "{}");
  } catch (e) {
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
  if (!schema?.properties) {
    return args;
  }

  const coerced = { ...args };
  for (const [key, value] of Object.entries(coerced)) {
    const propSchema = schema.properties[key];
    if (!propSchema) {
      continue;
    }

    if (
      propSchema.type === "string" &&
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

export function getStringArg(
  args: Record<string, unknown>,
  argName: string,
  allowEmpty = false,
): string {
  if (!args || !(argName in args)) {
    throw new Error(
      `引数「${argName}」が必要です${allowEmpty ? "" : "（空欄や空白のみは不可）"}。型: string`,
    );
  }

  let value = args[argName];

  // Handle case where JSON was parsed into an object by the tool call parser.
  // If the arguments to the tool call are valid JSON (e.g. the model attempts to create a .json file)
  // the earlier call to JSON.parse() will have deeply parsed the returned arguments.
  // If that has happened, convert back to string.
  if (typeof value === "object" && value !== null) {
    try {
      value = JSON.stringify(value);
      return value;
    } catch (e) {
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
  args: Record<string, unknown>,
  argName: string,
  allowEmpty = false,
) {
  if (typeof args?.[argName] === "undefined") {
    return undefined;
  }
  return getStringArg(args, argName, allowEmpty);
}

export function getNumberArg(
  args: Record<string, unknown>,
  argName: string,
): number {
  if (!args || !(argName in args)) {
    throw new Error(`引数「${argName}」が必要です（型: number）`);
  }
  const value = args[argName];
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
  args: Record<string, unknown>,
  argName: string,
  required = false,
) {
  if (!args || !(argName in args)) {
    if (required) {
      throw new Error(`引数「${argName}」が必要です（型: boolean）`);
    } else {
      return undefined;
    }
  }
  if (typeof args[argName] === "string") {
    if (args[argName].toLowerCase() === "false") {
      return false;
    }
    if (args[argName].toLowerCase() === "true") {
      return true;
    }
  }
  if (typeof args[argName] !== "boolean") {
    throw new Error(
      `引数「${argName}」はtrueまたはfalseのブール値でなければなりません`,
    );
  }
  return args[argName];
}
