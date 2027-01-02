// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  AssistantChatMessage,
  ChatMessage,
  ThinkingChatMessage,
  UserChatMessage,
} from "core";
import { memo } from "react";

export interface MessageProps {
  message: ChatMessage;
}

function renderMessageText(text: string, key?: string) {
  return (
    <span key={key} className="whitespace-pre-wrap">
      {text}
    </span>
  );
}

export function renderMessageRole(role: ChatMessage["role"]) {
  return (
    <div>
      <span className="bg-(--vscode-list-inactiveSelectionBackground)">
        {role}
      </span>
    </div>
  );
}

function renderMessageContent(
  message: AssistantChatMessage | UserChatMessage | ThinkingChatMessage,
) {
  if (typeof message.content === "string") {
    return renderMessageText(message.content);
  }
  return message.content.map((part, index) => {
    if (part.type === "text") {
      return renderMessageText(part.text, `content-${index}`);
    }
    return (
      // ログメッセージの content パーツは静的不変で一意 id がないため
      // index キーが安全（意図的）。
      // eslint-disable-next-line @eslint-react/no-array-index-key -- static content parts, no stable id
      <div key={`content-${index}`}>画像: {part.imageUrl.url}</div>
    );
  });
}

export function renderMessage(message: ChatMessage, includeRole: boolean) {
  switch (message.role) {
    case "assistant":
      return (
        <>
          {includeRole ? renderMessageRole(message.role) : ""}
          {message.toolCalls
            ? message.toolCalls.map((toolCall) => (
                <pre key={toolCall.id}>
                  ツール呼び出し: {JSON.stringify(toolCall, undefined, 2)}
                </pre>
              ))
            : ""}
          {renderMessageContent(message)}
        </>
      );
      break;
    case "thinking":
      return (
        <>
          {includeRole ? renderMessageRole(message.role) : ""}
          {message.toolCalls
            ? message.toolCalls.map((toolCall) => (
                <pre key={toolCall.id}>
                  ツール呼び出し: {JSON.stringify(toolCall, undefined, 2)}
                </pre>
              ))
            : ""}
          {renderMessageContent(message)}
          {message.redactedThinking !== undefined &&
            message.redactedThinking !== "" && (
              <pre>Redacted Thinking: {message.redactedThinking}</pre>
            )}
          {message.signature !== undefined && message.signature !== "" && (
            <pre>Signature: {message.signature}</pre>
          )}
        </>
      );
      break;
    case "user":
      return (
        <>
          {includeRole ? renderMessageRole(message.role) : ""}
          {renderMessageContent(message)}
        </>
      );
      break;
    case "system":
      return (
        <>
          {includeRole ? renderMessageRole(message.role) : ""}
          {renderMessageText(message.content)}
        </>
      );
    case "tool":
      return (
        <>
          {includeRole ? renderMessageRole(message.role) : ""}
          <pre>Tool Call ID: {message.toolCallId}</pre>
          {renderMessageText(message.content)}
        </>
      );
      break;
  }
}

// 外側の const 束縛を shadow しないため、Inner と命名する。
const Message = memo(({ message }: MessageProps) => {
  return renderMessage(message, true);
});

export default Message;
