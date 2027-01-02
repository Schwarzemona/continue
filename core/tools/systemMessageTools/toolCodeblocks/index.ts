// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { Tool, ToolCallState } from "../../..";
import type { SystemMessageToolsFramework } from "../types";
import { handleToolCallBuffer } from "./parseSystemToolCall";

export class SystemMessageToolCodeblocksFramework implements SystemMessageToolsFramework {
  // Poor models are really bad at following instructions, alternate starts allowed:
  acceptedToolCallStarts: [string, string][] = [
    ["```tool\n", "```tool\n"],
    ["tool_name:", "```tool\nTOOL_NAME:"],
  ];

  toolCallStateToSystemToolCall(state: ToolCallState): string {
    const parts = ["```tool"];
    parts.push(`TOOL_NAME: ${state.toolCall.function.name}`);
    try {
      const parsedArgs: unknown = state.parsedArgs;
      if (typeof parsedArgs === "object" && parsedArgs !== null) {
        for (const [arg, value] of Object.entries(
          parsedArgs as Record<string, unknown>,
        )) {
          parts.push(`BEGIN_ARG: ${arg}`);
          parts.push(JSON.stringify(value));
          parts.push(`END_ARG`);
        }
      }
    } catch (_e) {
      console.log("Failed to stringify json args", state.parsedArgs);
    }
    // TODO - include tool call id for parallel. Confuses dumb models
    parts.push("```");
    return parts.join("\n");
  }

  handleToolCallBuffer = handleToolCallBuffer;

  toolToSystemToolDefinition(tool: Tool): string {
    let toolDefinition = `\`\`\`tool_definition\nTOOL_NAME: ${tool.function.name}\n`;

    if (
      tool.function.description !== undefined &&
      tool.function.description !== ""
    ) {
      toolDefinition += `TOOL_DESCRIPTION:\n${tool.function.description}\n`;
    }

    if (tool.function.parameters && "properties" in tool.function.parameters) {
      for (const [key, value] of Object.entries(
        tool.function.parameters.properties as Record<string, unknown>,
      )) {
        const requiredValue: unknown = tool.function.parameters.required;
        const isRequired =
          Array.isArray(requiredValue) && requiredValue.includes(key);
        const requiredText = isRequired ? "必須" : "任意";

        const fields: Record<string, unknown> =
          typeof value === "object" && value !== null
            ? (value as Record<string, unknown>)
            : {};
        const argType =
          typeof fields.type === "string" ? fields.type : "string";
        const argDescription =
          typeof fields.description === "string" ? fields.description : "";

        toolDefinition += `TOOL_ARG: ${key} (${argType}, ${requiredText})\n`;
        if (argDescription) {
          toolDefinition += `${argDescription}\n`;
        }
        toolDefinition += `END_ARG\n`;
      }
    }

    toolDefinition += `\`\`\``;
    return toolDefinition.trim();
  }

  systemMessagePrefix = `あなたにはツールが使用できます。ツールを呼び出すには、以下に示すツールコードブロックの形式と完全に一致する形で応答してください。

重要: 正確な構文に従ってください。XML タグ、JSON オブジェクト、その他の形式でのツール呼び出しは使用しないでください。`;

  systemMessageSuffix = `ツール使用の規則:
1. ツールを呼び出すには、上で示した形式と完全に一致するツールコードブロックを出力してください。
2. コードブロックは必ず新しい行から開始してください。
3. 一度に呼び出せるツールは 1 つだけです。
4. ツールコードブロックは応答の末尾に置いてください。閉じフェンスの直後で停止してください。
5. <tool_call> や <function=...> のような XML タグでツール呼び出しを囲まないでください。
6. ツール呼び出しに JSON 形式を使用しないでください。
7. 上に記載されていないツールを勝手に作らないでください。
8. 記載されたツールでユーザーの要求に応えられる場合は、推測で済ませるのではなくそのツールを使用してください。
9. 存在するかどうかわからないファイルに対する操作を行わないでください。関連するファイルを見つけるためにツールを使用してください。`;

  exampleDynamicToolDefinition = `
\`\`\`tool_definition
TOOL_NAME: example_tool
TOOL_ARG: arg_1 (string, 必須)
最初の引数の説明
END_ARG
TOOL_ARG: arg_2 (number, 任意)
END_ARG
\`\`\``.trim();

  exampleDynamicToolCall = `
\`\`\`tool
TOOL_NAME: example_tool
BEGIN_ARG: arg_1
引数1の
値
END_ARG
BEGIN_ARG: arg_2
3
END_ARG
\`\`\``.trim();

  createSystemMessageExampleCall(
    toolName: string,
    prefix: string,
    exampleArgs: [string, string | number][] = [],
  ) {
    let callExample = `\`\`\`tool
TOOL_NAME: ${toolName}`;

    // Add each argument dynamically
    for (const [argName, argValue] of exampleArgs) {
      callExample += `
BEGIN_ARG: ${argName}
${argValue}
END_ARG`;
    }

    callExample += `
\`\`\``;

    return `${prefix.trim()}
${callExample}`;
  }
}
