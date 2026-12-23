// File name: continueAssistantTurn.test.ts
// © 2026 Schwarzemona All rights reserved.
// New in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ModelDescription } from "core";
import { renderChatMessage } from "core/util/messageContent";
import { describe, expect, it, vi } from "vitest";
import { createMockStore, getEmptyRootState } from "../../util/test/mockStore";
import type { RootState } from "../store";
import { continueAssistantTurn } from "./continueAssistantTurn";

const mockOpenAiModel: ModelDescription = {
  title: "GPT-4o",
  model: "gpt-4o",
  provider: "openai",
  underlyingProviderName: "openai",
  completionOptions: {},
};

const mockAnthropicModel: ModelDescription = {
  title: "Claude 3.5 Sonnet",
  model: "claude-3-5-sonnet-20241022",
  provider: "anthropic",
  underlyingProviderName: "anthropic",
  completionOptions: {},
};

function getBaseState() {
  const state = getEmptyRootState();
  state.config.config.selectedModelByRole.chat = mockOpenAiModel;
  return state;
}

function getTruncatedAssistantState() {
  const state = getBaseState();
  state.session.history = [
    {
      message: { id: "1", role: "user", content: "Write a long story" },
      contextItems: [],
    },
    {
      message: { id: "2", role: "assistant", content: "Once upon a time" },
      contextItems: [],
    },
  ];
  return state;
}

describe("continueAssistantTurn", () => {
  it("user ターンを追加せず末尾の assistant を prefill で続行する", async () => {
    const store = createMockStore(getTruncatedAssistantState());
    const messenger = store.mockIdeMessenger;

    messenger.responses["llm/compileChat"] = {
      compiledChatMessages: [
        { role: "user", content: "Write a long story" },
        { role: "assistant", content: "Once upon a time" },
      ],
      didPrune: false,
      contextPercentage: 0.3,
    };
    messenger.chatResponse = [
      { role: "assistant", content: ", in a distant land" },
    ];

    const streamChatArgs: {
      messages: { role: string }[];
      completionOptions: { temperature?: number };
    }[] = [];
    const originalStreamChat = messenger.llmStreamChat.bind(messenger);
    messenger.llmStreamChat = ((msg: any, signal: AbortSignal) => {
      streamChatArgs.push(msg);
      return originalStreamChat(msg, signal);
    }) as typeof messenger.llmStreamChat;

    const result = await store.dispatch(
      continueAssistantTurn({ index: 1 }) as any,
    );
    expect(result.payload).toBe(true);

    // 送信メッセージは末尾が assistant(prefill)で、temperature は 1
    expect(streamChatArgs).toHaveLength(1);
    expect(streamChatArgs[0].messages.at(-1)?.role).toBe("assistant");
    expect(streamChatArgs[0].completionOptions.temperature).toBe(1);

    // user メッセージは追加されず、既存 assistant へ追記される
    const history = (store.getState() as RootState).session.history;
    expect(history).toHaveLength(2);
    expect(history[1].message.role).toBe("assistant");
    expect(renderChatMessage(history[1].message)).toBe(
      "Once upon a time, in a distant land",
    );
  });

  it("末尾が assistant でない場合は false を返し何も送信しない", async () => {
    const state = getBaseState();
    state.session.history = [
      {
        message: { id: "1", role: "user", content: "Hello" },
        contextItems: [],
      },
    ];
    const store = createMockStore(state);
    const streamChatSpy = vi.spyOn(store.mockIdeMessenger, "llmStreamChat");

    const result = await store.dispatch(
      continueAssistantTurn({ index: 0 }) as any,
    );
    expect(result.payload).toBe(false);
    expect(streamChatSpy).not.toHaveBeenCalled();
  });

  it("クリックされた item が会話末尾でない場合は false を返し何も送信しない", async () => {
    // 履歴途中の assistant(次に user が続く)も ResponseActions が表示されるため、
    // 末尾でない index のクリックは continuation 対象にしないことを確認する
    const state = getTruncatedAssistantState();
    state.session.history = [
      ...state.session.history,
      {
        message: { id: "3", role: "user", content: "次はこれ" },
        contextItems: [],
      },
      {
        message: { id: "4", role: "assistant", content: "Another answer" },
        contextItems: [],
      },
    ];
    const store = createMockStore(state);
    const streamChatSpy = vi.spyOn(store.mockIdeMessenger, "llmStreamChat");

    // 途中の assistant(index 1、次に user が続く)のクリックは
    // continuation 対象にならないことを確認(末尾は index 3)
    const result = await store.dispatch(
      continueAssistantTurn({ index: 1 }) as any,
    );
    expect(result.payload).toBe(false);
    expect(streamChatSpy).not.toHaveBeenCalled();
  });

  it("末尾 assistant に tool call が含まれる場合は false を返す", async () => {
    const state = getTruncatedAssistantState();
    const lastItem = state.session.history.at(-1)!;
    lastItem.toolCallStates = [
      {
        toolCallId: "tc-1",
        toolCall: {
          id: "tc-1",
          type: "function",
          function: { name: "read_currently_open_file", arguments: "{}" },
        },
        status: "generated",
        output: [],
      } as any,
    ];
    const store = createMockStore(state);
    const streamChatSpy = vi.spyOn(store.mockIdeMessenger, "llmStreamChat");

    const result = await store.dispatch(
      continueAssistantTurn({ index: 1 }) as any,
    );
    expect(result.payload).toBe(false);
    expect(streamChatSpy).not.toHaveBeenCalled();
  });

  it("Anthropic + reasoning 有効時は prefill 不可のため false を返す", async () => {
    const state = getTruncatedAssistantState();
    state.config.config.selectedModelByRole.chat = mockAnthropicModel;
    state.session.hasReasoningEnabled = true;
    const store = createMockStore(state);
    const streamChatSpy = vi.spyOn(store.mockIdeMessenger, "llmStreamChat");

    const result = await store.dispatch(
      continueAssistantTurn({ index: 1 }) as any,
    );
    expect(result.payload).toBe(false);
    expect(streamChatSpy).not.toHaveBeenCalled();
  });
});
