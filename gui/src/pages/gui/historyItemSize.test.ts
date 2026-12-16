// File name: historyItemSize.test.ts
// © 2026 Schwarzemona All rights reserved.
import type { ToolCallState } from "core";
import { describe, expect, it } from "vitest";
import type { ChatHistoryItemWithMessageId } from "../../redux/slices/sessionSlice";
import { estimateHistoryItemSize } from "./historyItemSize";

function makeItem(
  message: ChatHistoryItemWithMessageId["message"],
  extra: Partial<ChatHistoryItemWithMessageId> = {},
): ChatHistoryItemWithMessageId {
  return {
    message,
    contextItems: [],
    ...extra,
  };
}

const toolCallState: ToolCallState = {
  toolCallId: "call-1",
  toolCall: {
    id: "call-1",
    type: "function",
    function: { name: "file_read", arguments: "{}" },
  },
  status: "done",
  parsedArgs: {},
};

describe("estimateHistoryItemSize", () => {
  it("未定義のアイテムは既定の見積もりを返す", () => {
    expect(estimateHistoryItemSize(undefined)).toBe(150);
  });

  it("tool ロールは幽霊高さ0を返す（ツール結果追加時の揺れの回帰テスト）", () => {
    const item = makeItem({
      id: "tool-1",
      role: "tool",
      content: "file contents...",
      toolCallId: "call-1",
    });
    expect(estimateHistoryItemSize(item)).toBe(0);
  });

  it("サマリーを保持するアイテムは高さを持つ", () => {
    const item = makeItem(
      { id: "tool-2", role: "tool", content: "", toolCallId: "call-2" },
      { conversationSummary: "summary text" },
    );
    expect(estimateHistoryItemSize(item)).toBe(150);
  });

  it("コンテンツ付き assistant は高さを持つ", () => {
    const item = makeItem({
      id: "a-1",
      role: "assistant",
      content: "hello",
    });
    expect(estimateHistoryItemSize(item)).toBe(150);
  });

  it("ツールコールのみの assistant も高さを持つ", () => {
    const item = makeItem(
      { id: "a-2", role: "assistant", content: "" },
      { toolCallStates: [toolCallState] },
    );
    expect(estimateHistoryItemSize(item)).toBe(150);
  });

  it("空の assistant は高さ0を返す", () => {
    const item = makeItem({ id: "a-3", role: "assistant", content: "" });
    expect(estimateHistoryItemSize(item)).toBe(0);
  });

  it("空の thinking は高さ0を返す", () => {
    const item = makeItem({ id: "t-1", role: "thinking", content: "" });
    expect(estimateHistoryItemSize(item)).toBe(0);
  });

  it("redactedThinking のみの thinking も高さを持つ", () => {
    const item = makeItem({
      id: "t-2",
      role: "thinking",
      content: "",
      redactedThinking: "redacted",
    });
    expect(estimateHistoryItemSize(item)).toBe(150);
  });

  it("user は高さを持つ", () => {
    const item = makeItem({ id: "u-1", role: "user", content: "question" });
    expect(estimateHistoryItemSize(item)).toBe(150);
  });
});
