// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ToolCallDelta } from "../../..";
import { createDelta } from "../systemToolUtils";
import type { ToolCallParseState } from "../types";

/*
  Efficiently applies chunks to a tool call state as they come in
  Expects chunks to be broken so that new lines and codeblocks are alone
  For now, this parser collects entire arg before
  This is because support for JSON booleans is tricky otherwise
*/
export function handleToolCallBuffer(
  chunk: string,
  state: ToolCallParseState,
): ToolCallDelta | undefined {
  // Add chunks
  const lineIndex = state.currentLineIndex;
  let lineChunks = state.lineChunks[lineIndex];
  if (lineChunks === undefined) {
    lineChunks = [];
    state.lineChunks[lineIndex] = lineChunks;
  }
  lineChunks.push(chunk);

  const isNewLine = chunk === "\n";
  if (isNewLine) {
    state.currentLineIndex++;
  }

  const line = lineChunks.join("");

  switch (lineIndex) {
    // The first line will be skipped (e.g. ```tool\n)
    case 0: {
      // non-standard start sequences will sometimes include stuff in the tool_name line
      const splitBuffer = line.split("\n");
      if (splitBuffer[0]) {
        state.lineChunks[0] = [splitBuffer[0], "\n"];
      }
      if (splitBuffer[1]) {
        state.lineChunks[1] = [splitBuffer[1]];
      }

      state.currentLineIndex = 1;
      // fall through: 非標準の開始列は tool_name 行の内容をここで処理する
    }
    // Tool name line - process once line 2 is reached
    case 1: {
      if (isNewLine) {
        const name = (line.split(/tool_?name:/i)[1] ?? "").trim();
        if (!name) {
          throw new Error("無効なツール名です");
        }
        return createDelta(name, "", state.toolCallId);
      }
      return;
    }
    default:
      if (state.isWithinArgStart) {
        if (isNewLine) {
          const argName = (line.split(/begin_?arg:/i)[1] ?? "").trim();
          if (!argName) {
            throw new Error("無効な引数開始行です");
          }
          state.currentArgName = argName;
          state.isWithinArgStart = false;
          const argPrefix = state.processedArgNames.size === 0 ? "{" : ",";
          return createDelta("", `${argPrefix}"${argName}":`, state.toolCallId);
        }
      } else if (
        state.currentArgName !== undefined &&
        state.currentArgName !== ""
      ) {
        if (isNewLine) {
          const isEndArgTag = /end_?arg/i.exec(line);
          if (isEndArgTag) {
            let trimmedValue = state.currentArgChunks.join("").trim();
            state.currentArgChunks.length = 0;
            state.processedArgNames.add(state.currentArgName);
            state.currentArgName = undefined;

            try {
              if (
                trimmedValue.startsWith("[") ||
                trimmedValue.startsWith("{")
              ) {
                trimmedValue = trimmedValue.replace(
                  /"((?:\\[\s\S]|[^"\\])*?)"/g,
                  (match) => {
                    const content = match.slice(1, -1);
                    // Replace unescaped newlines
                    return `"${content
                      .replace(/([^\\])\n/g, "$1\\n")
                      .replace(/^\n/g, "\\n")}"`;
                  },
                );
              }
              const parsed: unknown = JSON.parse(trimmedValue);
              const stringifiedArg = JSON.stringify(parsed);
              return createDelta("", stringifiedArg, state.toolCallId);
            } catch (_e) {
              const stringifiedArg = JSON.stringify(trimmedValue);
              return createDelta("", stringifiedArg, state.toolCallId);
            }
          } else {
            state.currentArgChunks.push(line);
          }
        }
      } else {
        // Check for entry into arg
        const isBeginArgLine = /begin_?arg:/i.exec(line);
        if (isBeginArgLine) {
          state.isWithinArgStart = true;
        }

        // Check for exit
        if (line === "```" || isNewLine) {
          state.done = true;
          // finish args JSON if applicable
          if (state.processedArgNames.size > 0) {
            return createDelta("", "}", state.toolCallId);
          }
        }
      }
  }
}
