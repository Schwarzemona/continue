// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  ChatMessage,
  CompletionOptions,
  LLMOptions,
} from "../../index.js";
import { BaseLLM } from "../index.js";

type MockMessage =
  ChatMessage | "REPEAT_LAST_MSG" | "REPEAT_SYSTEM_MSG" | "ERROR";

// extraBodyProperties 由来で形が保証されないため、unknown から検証する
function isMockMessage(value: unknown): value is MockMessage {
  if (
    value === "REPEAT_LAST_MSG" ||
    value === "REPEAT_SYSTEM_MSG" ||
    value === "ERROR"
  ) {
    return true;
  }
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const message = value as Record<string, unknown>;
  return (
    typeof message.role === "string" &&
    (typeof message.content === "string" || Array.isArray(message.content))
  );
}

function parseChatStreams(value: unknown): MockMessage[][] | undefined {
  if (
    !Array.isArray(value) ||
    !value.every(
      (stream) => Array.isArray(stream) && stream.every(isMockMessage),
    )
  ) {
    return undefined;
  }
  return value;
}

class MockLLM extends BaseLLM {
  public completion = "Test Completion";
  public chatStreams: MockMessage[][] | undefined;
  static providerName = "mock";

  constructor(options: LLMOptions) {
    super(options);
    this.templateMessages = undefined;
    this.chatStreams = parseChatStreams(
      options.requestOptions?.extraBodyProperties?.chatStream,
    );
  }

  // eslint-disable-next-line @typescript-eslint/require-await -- AsyncGenerator 契約のため async を維持、await は意味を持たない
  protected async *_streamComplete(
    _prompt: string,
    _signal: AbortSignal,
    _options: CompletionOptions,
  ): AsyncGenerator<string> {
    yield this.completion;
  }

  // eslint-disable-next-line @typescript-eslint/require-await -- AsyncGenerator 契約のため async を維持、await は意味を持たない
  protected async *_streamChat(
    messages: ChatMessage[],
    _signal: AbortSignal,
    _options: CompletionOptions,
  ): AsyncGenerator<ChatMessage> {
    if (this.chatStreams !== undefined) {
      const chatStreamIndex =
        messages.filter((m) => m.role === "user" || m.role === "tool").length -
        1;
      // 範囲外インデックスでは undefined になる（型は要素型を返す）ため範囲で判定する
      if (chatStreamIndex >= 0 && chatStreamIndex < this.chatStreams.length) {
        const chatStream = this.chatStreams[chatStreamIndex];
        for (const message of chatStream) {
          switch (message) {
            case "REPEAT_LAST_MSG":
              yield {
                role: "assistant",
                content: messages[messages.length - 1].content,
              };
              break;
            case "REPEAT_SYSTEM_MSG":
              yield {
                role: "assistant",
                content:
                  messages.find((m) => m.role === "system")?.content ?? "",
              };
              break;
            case "ERROR":
              throw new Error("意図的なエラーです");
            default:
              yield message;
          }
        }
      }
      return;
    }

    for (const char of this.completion) {
      yield {
        role: "assistant",
        content: char,
      };
    }
  }
}

export default MockLLM;
