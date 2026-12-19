// File name: conversationCompaction.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { describe, expect, it, vi } from "vitest";
import type {
  AssistantChatMessage,
  ChatHistoryItem,
  ILLM,
  PromptLog,
  Session,
} from "../index.js";
import { compactConversation } from "./conversationCompaction";
import type { HistoryManager } from "./history";

const SESSION_ID = "compaction-abort-session";

function makeItem(content: string): ChatHistoryItem {
  return {
    message: { role: "user", content },
    contextItems: [],
  };
}

function makeHistoryManager(history: ChatHistoryItem[]) {
  const session = {
    sessionId: SESSION_ID,
    title: "compaction session",
    workspaceDirectory: "file:///workspace",
    history,
    chatModelTitle: null,
  } as unknown as Session;
  const load = vi.fn(() => session);
  const save = vi.fn();
  const historyManager = { load, save } as unknown as HistoryManager;
  return { historyManager, load, save };
}

function makeModel(streamChat: ILLM["streamChat"]): ILLM {
  return { streamChat } as unknown as ILLM;
}

const EMPTY_LOG: PromptLog = {
  prompt: "",
  completion: "",
  modelProvider: "test",
  modelTitle: "test",
};

describe("compactConversation abort handling", () => {
  it("compactConversation は中断なしで要約を保存する", async () => {
    const { historyManager, save } = makeHistoryManager([makeItem("hello")]);
    const model = makeModel(async function* (): AsyncGenerator<
      AssistantChatMessage,
      PromptLog
    > {
      yield { role: "assistant", content: "まとめ本文" };
      return EMPTY_LOG;
    });

    const controller = new AbortController();
    await compactConversation({
      sessionId: SESSION_ID,
      index: 0,
      historyManager,
      currentModel: model,
      signal: controller.signal,
    });

    expect(save).toHaveBeenCalledTimes(1);
    const saved = save.mock.calls[0][0] as Session;
    expect(saved.history[0].conversationSummary).toBe("まとめ本文");
  });

  it("compactConversation は streamChat が中断で throw した場合保存しない", async () => {
    const { historyManager, save } = makeHistoryManager([makeItem("hello")]);
    const model = makeModel(async function* (): AsyncGenerator<
      AssistantChatMessage,
      PromptLog
    > {
      yield { role: "assistant", content: "partial" };
      throw Object.assign(new Error("aborted"), { name: "AbortError" });
    });

    const controller = new AbortController();
    await expect(
      compactConversation({
        sessionId: SESSION_ID,
        index: 0,
        historyManager,
        currentModel: model,
        signal: controller.signal,
      }),
    ).rejects.toThrow();

    expect(save).not.toHaveBeenCalled();
  });

  it("compactConversation は signal が中断済みで streamChat が静かに停止した場合保存しない", async () => {
    const { historyManager, save } = makeHistoryManager([makeItem("hello")]);
    const model = makeModel(async function* (): AsyncGenerator<
      AssistantChatMessage,
      PromptLog
    > {
      yield* [];
      return EMPTY_LOG;
    });

    const controller = new AbortController();
    controller.abort();
    await compactConversation({
      sessionId: SESSION_ID,
      index: 0,
      historyManager,
      currentModel: model,
      signal: controller.signal,
    });

    expect(save).not.toHaveBeenCalled();
  });

  it("compactConversation は先頭に固定の system プロンプトを付けて要約を依頼する", async () => {
    let received: Parameters<ILLM["streamChat"]>[0] | undefined;
    const { historyManager, save } = makeHistoryManager([makeItem("hello")]);
    const model = makeModel(async function* (messages): AsyncGenerator<
      AssistantChatMessage,
      PromptLog
    > {
      received = messages;
      yield { role: "assistant", content: "まとめ本文" };
      return EMPTY_LOG;
    });

    await compactConversation({
      sessionId: SESSION_ID,
      index: 0,
      historyManager,
      currentModel: model,
      signal: new AbortController().signal,
    });

    expect(received?.[0].role).toBe("system");
    expect(received?.[0].content).toContain("Continueの要約機能");
    // 履歴本文と要約依頼(user)は system の後ろ
    expect(received?.at(-1)?.role).toBe("user");
    expect(save).toHaveBeenCalledTimes(1);
  });
});
