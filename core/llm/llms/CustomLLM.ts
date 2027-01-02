// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  ChatMessage,
  CompletionOptions,
  CustomLLM,
  LLMOptions,
} from "../../index.js";
import { renderChatMessage } from "../../util/messageContent.js";
import { BaseLLM } from "../index.js";

class CustomLLMClass extends BaseLLM {
  get providerName() {
    return "custom";
  }

  private readonly customStreamCompletion?: (
    prompt: string,
    signal: AbortSignal,
    options: CompletionOptions,
    fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
  ) => AsyncGenerator<string>;

  private readonly customStreamChat?: (
    messages: ChatMessage[],
    signal: AbortSignal,
    options: CompletionOptions,
    fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
  ) => AsyncGenerator<ChatMessage | string>;

  // ユーザー設定由来のため options が欠けている場合も受け付け、既定値で補う
  constructor(custom: Omit<CustomLLM, "options"> & { options?: LLMOptions }) {
    super(custom.options ?? { model: "custom" });
    this.customStreamCompletion = custom.streamCompletion;
    this.customStreamChat = custom.streamChat;
  }

  protected async *_streamChat(
    messages: ChatMessage[],
    signal: AbortSignal,
    options: CompletionOptions,
  ): AsyncGenerator<ChatMessage> {
    if (this.customStreamChat) {
      for await (const content of this.customStreamChat(
        messages,
        signal,
        options,
        (...args) => this.fetch(...args),
      )) {
        if (typeof content === "string") {
          yield { role: "assistant", content };
        } else {
          yield content;
        }
      }
    } else {
      for await (const update of super._streamChat(messages, signal, options)) {
        yield update;
      }
    }
  }

  protected async *_streamComplete(
    prompt: string,
    signal: AbortSignal,
    options: CompletionOptions,
  ): AsyncGenerator<string> {
    if (this.customStreamCompletion) {
      for await (const content of this.customStreamCompletion(
        prompt,
        signal,
        options,
        (...args) => this.fetch(...args),
      )) {
        yield content;
      }
    } else if (this.customStreamChat) {
      for await (const content of this.customStreamChat(
        [{ role: "user", content: prompt }],
        signal,
        options,
        (...args) => this.fetch(...args),
      )) {
        if (typeof content === "string") {
          yield content;
        } else {
          yield renderChatMessage(content);
        }
      }
    } else {
      throw new Error(
        "config.ts のカスタム LLM では、streamCompletion または streamChat のいずれかを定義する必要があります",
      );
    }
  }
}

export default CustomLLMClass;
