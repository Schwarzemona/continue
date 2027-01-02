// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { BaseLlmApi } from "@continuedev/openai-adapters";

import type { ILLM, LLMFullCompletionOptions } from "..";

import { removeCodeBlocksAndTrim, removeQuotesAndEscapes } from ".";

import type { FromCoreProtocol, ToCoreProtocol } from "../protocol";
import type { IMessenger } from "../protocol/messenger";
import { renderChatMessage } from "./messageContent";
import { convertFromUnifiedHistory } from "./messageConversion";

export class ChatDescriber {
  static prompt: string | undefined =
    "下記に基づき、会話のタイトルを回答してください。\n- 長さは16文字まで\n- 言語は会話の言語を使用すること\n- 内容に直接関係ない限り、動詞の使用は避けること\n- 追加の説明やテキストは一切含めないこと\n- 文末の句読点は不要\n\n";
  static messenger: IMessenger<ToCoreProtocol, FromCoreProtocol>;

  static async describe(
    model: ILLM,
    completionOptions: LLMFullCompletionOptions,
    message: string,
  ): Promise<string | undefined> {
    if (ChatDescriber.prompt === undefined || ChatDescriber.prompt === "") {
      return;
    }

    // Clean up and distill the message we want to send to the LLM
    message = removeCodeBlocksAndTrim(message);

    if (!message) {
      return;
    }

    completionOptions.reasoning = true;

    // Prompt the user's current LLM for the title
    // Use streamChat to exclude thinking/reasoning content from the result
    let completion = "";
    for await (const chunk of model.streamChat(
      [
        {
          role: "system",
          content: ChatDescriber.prompt,
        },
        {
          role: "user",
          content: message,
        },
      ],
      new AbortController().signal,
      completionOptions,
    )) {
      if (chunk.role === "assistant") {
        completion += renderChatMessage(chunk);
      }
    }

    // Set the title
    return removeQuotesAndEscapes(completion);
  }

  // CLI-specific method that works with BaseLlmApi
  static async describeWithBaseLlmApi(
    llmApi: BaseLlmApi,
    modelConfig: { model: string },
    message: string,
  ): Promise<string | undefined> {
    if (ChatDescriber.prompt === undefined || ChatDescriber.prompt === "") {
      return;
    }

    // Clean up and distill the message we want to send to the LLM
    message = removeCodeBlocksAndTrim(message);

    if (!message) {
      return;
    }

    try {
      // Create the chat message in the unified format
      const chatMessage = {
        role: "user" as const,
        content: ChatDescriber.prompt + message,
      };

      // Convert to OpenAI format - use a simple fallback to avoid import issues
      const openaiMessages = convertFromUnifiedHistory([
        {
          message: chatMessage,
          contextItems: [],
        },
      ]);

      // Set up completion options for non-streaming
      const completionOptions = {
        model: modelConfig.model,
        messages: openaiMessages,
        stream: false as const,
        reasoning: true,
      };

      // Call the LLM
      const titleResponse = await llmApi.chatCompletionNonStream(
        completionOptions,
        new AbortController().signal,
      );

      // Extract and clean up the response
      // API 応答由来で、型が必須でも choices が欠けることがある。
      const choices: unknown = titleResponse.choices;
      if (Array.isArray(choices) && choices.length > 0) {
        const content = titleResponse.choices[0].message.content;
        if (content !== null && content !== "") {
          return removeQuotesAndEscapes(content);
        }
      }

      return undefined;
    } catch (_error) {
      return undefined;
    }
  }

  //   // TODO: Allow the user to manually set specific/tailored prompts to generate their titles
  //   static async setup() {
  //     if(config?.prompt) {
  //         ChatDescriber.prompt = config?.prompt;
  //     }
  //   }
}
