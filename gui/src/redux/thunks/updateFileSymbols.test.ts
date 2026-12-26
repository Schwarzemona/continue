// File name: updateFileSymbols.test.ts
// © 2026 Schwarzemona All rights reserved.
import type { SymbolWithRange } from "core";
import { describe, expect, it, vi } from "vitest";
import { createMockStore, getEmptyRootState } from "../../util/test/mockStore";
import type { ChatHistoryItemWithMessageId } from "../slices/sessionSlice";
import type { RootState } from "../store";
import {
  MAX_TOOL_OUTPUT_FILES_PER_UPDATE,
  updateFileSymbolsFromToolOutputs,
} from "./updateFileSymbols";

function makeSymbol(uri: string): SymbolWithRange {
  return {
    name: `sym-${uri}`,
    filepath: uri,
    type: "function_declaration",
    range: {
      start: { line: 0, character: 0 },
      end: { line: 1, character: 0 },
    },
    content: "function sym() {}",
  };
}

// 実経路と同じ形: ツール出力は assistant アイテムの toolCallStates[].output に保存される
function makeAssistantWithToolOutputs(
  toolCallId: string,
  uris: string[],
): ChatHistoryItemWithMessageId {
  return {
    message: {
      role: "assistant",
      content: "",
      id: `assistant-${toolCallId}`,
    },
    contextItems: [],
    toolCallStates: [
      {
        toolCallId,
        toolCall: {
          id: toolCallId,
          type: "function",
          function: { name: "read_file", arguments: "{}" },
        },
        status: "done",
        parsedArgs: {},
        output: uris.map((uri, i) => ({
          content: "contents",
          name: `file${i}.ts`,
          description: "",
          uri: { type: "file", value: uri },
        })),
      },
    ],
  };
}

describe("updateFileSymbolsFromToolOutputs", () => {
  it("fetches symbols for tool-touched files not yet symbolized", async () => {
    const store = createMockStore({
      session: {
        ...getEmptyRootState().session,
        history: [
          makeAssistantWithToolOutputs("tc-1", [
            "file:///existing.ts",
            "file:///fresh.ts",
          ]),
        ],
        symbols: { "file:///existing.ts": [makeSymbol("file:///existing.ts")] },
      },
    });
    const handler = vi.fn(async (data: { uris: string[] }) =>
      Object.fromEntries(data.uris.map((uri) => [uri, [makeSymbol(uri)]])),
    );
    store.mockIdeMessenger.responseHandlers["context/getSymbolsForFiles"] =
      handler;

    await store.dispatch(updateFileSymbolsFromToolOutputs() as any);

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0].uris).toEqual(["file:///fresh.ts"]);
    const symbols = (store.getState() as RootState).session.symbols;
    expect(symbols["file:///fresh.ts"]).toBeDefined();
    expect(symbols["file:///existing.ts"]).toBeDefined();
  });

  it("caps fetches at MAX_TOOL_OUTPUT_FILES_PER_UPDATE, newer tool outputs first", async () => {
    const olderUris = Array.from(
      { length: 9 },
      (_, i) => `file:///older${i}.ts`,
    );
    const newerUris = Array.from(
      { length: 3 },
      (_, i) => `file:///newer${i}.ts`,
    );
    const store = createMockStore({
      session: {
        ...getEmptyRootState().session,
        history: [
          makeAssistantWithToolOutputs("tc-old", olderUris),
          makeAssistantWithToolOutputs("tc-new", newerUris),
        ],
      },
    });
    const handler = vi.fn(async (data: { uris: string[] }) =>
      Object.fromEntries(data.uris.map((uri) => [uri, [makeSymbol(uri)]])),
    );
    store.mockIdeMessenger.responseHandlers["context/getSymbolsForFiles"] =
      handler;

    await store.dispatch(updateFileSymbolsFromToolOutputs() as any);

    const requested: string[] = handler.mock.calls[0][0].uris;
    expect(requested).toHaveLength(MAX_TOOL_OUTPUT_FILES_PER_UPDATE);
    // 新しいツール出力のファイルが優先される
    for (const uri of newerUris) {
      expect(requested).toContain(uri);
    }
  });

  it("ignores plain context items that are not tool call outputs", async () => {
    const store = createMockStore({
      session: {
        ...getEmptyRootState().session,
        history: [
          {
            message: {
              role: "assistant",
              content: "answer",
              id: "assistant-1",
            },
            contextItems: [
              {
                content: "contents",
                name: "assistantAttached.ts",
                description: "",
                id: { providerTitle: "test", itemId: "attach-1" },
                uri: { type: "file", value: "file:///assistantAttached.ts" },
              },
            ],
          },
        ],
      },
    });
    const handler = vi.fn(async (_data: { uris: string[] }) => ({}));
    store.mockIdeMessenger.responseHandlers["context/getSymbolsForFiles"] =
      handler;

    await store.dispatch(updateFileSymbolsFromToolOutputs() as any);

    expect(handler).not.toHaveBeenCalled();
  });
});
