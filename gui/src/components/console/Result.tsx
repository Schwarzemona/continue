// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { memo } from "react";
import type { LLMResult } from "../../hooks/useLLMLog";
import { renderMessage } from "./Message";

interface ResultProps {
  result: LLMResult;
  prevResult: LLMResult | undefined;
}

// 外側の const 束縛を shadow しないため、Inner と命名する。
const Result = memo(function ResultInner({ result, prevResult }: ResultProps) {
  switch (result.kind) {
    case "chunk":
      return <span>{result.chunk}</span>;
      break;
    case "message":
      switch (result.message.role) {
        case "assistant":
        case "thinking": {
          const includeRole = !(
            prevResult?.kind === "message" &&
            prevResult.message.role === result.message.role
          );
          return renderMessage(result.message, includeRole);
        }
        case "system":
        case "tool":
        case "user":
        default:
          // We don't expect anything but AssistantChatMessages and ThinkingChatMessages in the reply
          // from the LLM output, but log them if they do occur.
          return (
            <div className="border-[color:var(--vscode-panel-border) border-2 border-solid p-1">
              {renderMessage(result.message, true)}
            </div>
          );
      }
      break;
  }
});

export default Result;
