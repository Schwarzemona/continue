// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { Tool, ToolCallState } from "core";
import Mustache from "mustache";
import { getStatusIntro } from "./utils";

interface ToolCallStatusMessageProps {
  tool: Tool | undefined;
  toolCallState: ToolCallState;
}

export function ToolCallStatusMessage({
  tool,
  toolCallState,
}: ToolCallStatusMessageProps) {
  if (!tool) return "ツールを使用";

  const toolName = tool.displayTitle ?? tool.function.name;
  const defaultToolDescription = `${toolName}ツール`;

  const futureMessage: string = tool.wouldLikeTo
    ? Mustache.render(tool.wouldLikeTo, toolCallState.parsedArgs)
    : `${defaultToolDescription}を使用`;
  // TODO go back and replace arg string values and tool names with <code> tags
  // to make them more readable

  const intro = getStatusIntro(toolCallState.status, tool.isInstant);
  let message = "";

  // Handle the special case for "done" status or instant tools that are calling
  if (
    toolCallState.status === "done" ||
    (tool.isInstant && toolCallState.status === "calling")
  ) {
    message = tool.hasAlready
      ? Mustache.render(tool.hasAlready, toolCallState.parsedArgs)
      : `${defaultToolDescription}を使用`;
  } else {
    switch (toolCallState.status) {
      case "generating":
      case "generated":
      case "canceled":
      case "errored":
        message = futureMessage;
        break;
      case "calling":
        message = tool.isCurrently
          ? Mustache.render(tool.isCurrently, toolCallState.parsedArgs)
          : `${defaultToolDescription}を呼び出し中`;
        break;
      default:
        message = defaultToolDescription;
    }
  }

  return (
    <div
      className="text-description line-clamp-4 min-w-0 wrap-break-word"
      data-testid="tool-call-title"
    >
      {`${message}`}
    </div>
  );
}
