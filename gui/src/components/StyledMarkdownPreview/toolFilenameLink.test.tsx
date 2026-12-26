// File name: toolFilenameLink.test.tsx
// © 2026 Schwarzemona All rights reserved.
import { act, render } from "@testing-library/react";
import type { SymbolWithRange } from "core";
import { Provider } from "react-redux";
import { describe, expect, it } from "vitest";
import StyledMarkdownPreview from ".";
import type { ChatHistoryItemWithMessageId } from "../../redux/slices/sessionSlice";
import { updateFileSymbols } from "../../redux/slices/sessionSlice";
import { createMockStore, getEmptyRootState } from "../../util/test/mockStore";

const toolFileUri = "file:///workspace/core/readFileRange.ts";

// 実経路と同じ形: ツール出力は assistant アイテムの toolCallStates[].output に保存され、
// role "tool" のアイテム自体には contextItems が載らない（callToolById →
// streamResponseAfterToolCall の順序により toolItem.contextItems 代入は空振りになる）。
const toolHistoryItem: ChatHistoryItemWithMessageId = {
  message: {
    role: "assistant",
    content: "reading the file",
    id: "assistant-message-1",
  },
  contextItems: [],
  toolCallStates: [
    {
      toolCallId: "tc-1",
      toolCall: {
        id: "tc-1",
        type: "function",
        function: {
          name: "read_file",
          arguments: JSON.stringify({ filepath: toolFileUri }),
        },
      },
      status: "done",
      parsedArgs: {},
      output: [
        {
          content: "function readFileRange() {}",
          name: "readFileRange.ts (0-5)",
          description: "readFileRange.ts",
          uri: { type: "file", value: toolFileUri },
        },
      ],
    },
  ],
};

function renderPreview(
  source: string,
  extraSession: Record<string, unknown> = {},
) {
  const store = createMockStore({
    session: {
      ...getEmptyRootState().session,
      history: [toolHistoryItem],
      ...extraSession,
    },
  });
  window.workspacePaths = ["file:///workspace"];
  const renderResult = render(
    <Provider store={store}>
      <StyledMarkdownPreview source={source} itemIndex={0} />
    </Provider>,
  );
  return { store, ...renderResult };
}

describe("tool-role context items as link sources", () => {
  it("renders a FilenameLink for a file touched by a tool call (toolCallStates.output)", () => {
    const { container } = renderPreview(
      "See `readFileRange.ts` for the implementation.",
    );

    const link = container.querySelector("span.cursor-pointer");
    expect(link).not.toBeNull();
    expect(link?.textContent).toContain("readFileRange.ts");
    // FilenameLink に置き換わったため該当箇所は <code> として描画されない
    expect(
      Array.from(container.querySelectorAll("code")).some(
        (el) => el.textContent === "readFileRange.ts",
      ),
    ).toBe(false);
  });

  it("leaves unrelated inline code plain", () => {
    const { container } = renderPreview("See `someOther.ts` for details.");

    expect(container.querySelector("span.cursor-pointer")).toBeNull();
    expect(
      Array.from(container.querySelectorAll("code")).some(
        (el) => el.textContent === "someOther.ts",
      ),
    ).toBe(true);
  });
});

const fileRangeSymbol: SymbolWithRange = {
  name: "readFileRange",
  filepath: toolFileUri,
  type: "function_declaration",
  range: {
    start: { line: 0, character: 0 },
    end: { line: 5, character: 1 },
  },
  content: "function readFileRange() {}",
};

describe("symbol links from tool-touched files", () => {
  it("renders SymbolLink when symbols are already present", () => {
    const { container } = renderPreview(
      "The `readFileRange` function reads lines.",
      { symbols: { [toolFileUri]: [fileRangeSymbol] } },
    );

    expect(container.querySelector("code.text-link")?.textContent).toBe(
      "readFileRange",
    );
  });

  it("retroactively links after symbols arrive (memo wall / symbolsEpoch)", () => {
    // シンボル未取得の状態で先に描画（memo 遮断で据え置かれる状況を作る）
    const { store, container } = renderPreview(
      "The `readFileRange` function reads lines.",
    );
    expect(container.querySelector("code.text-link")).toBeNull();

    // 非同期取得完了を模して updateFileSymbols をディスパッチ
    act(() => {
      store.dispatch(
        updateFileSymbols({ [toolFileUri]: [fileRangeSymbol] }) as any,
      );
    });

    // symbolsEpoch により既存メッセージが再評価され、リンクが後追い反映される
    expect(container.querySelector("code.text-link")?.textContent).toBe(
      "readFileRange",
    );
  });
});
