import { ChatHistoryItem, ContextItem, ToolCallState } from "core";
import { describe, expect, it } from "vitest";
import {
  AUTO_COMPACT_THRESHOLD,
  selectCompactionCutoffIndex,
} from "./compactionCutoff";

function uniqueWords(itemIndex: number, count: number): string {
  return Array.from(
    { length: count },
    (_, j) => `salt${itemIndex}token${j}xyz`,
  ).join(" ");
}

function makeItem(
  index: number,
  wordCount: number,
  extra: Partial<ChatHistoryItem> = {},
): ChatHistoryItem {
  // cutoff は assistant の StepContainer 位置のみ選べるため、交互に user/assistant を置く
  return {
    message: {
      id: `item-${index}`,
      role: index % 2 === 0 ? "user" : "assistant",
      content: uniqueWords(index, wordCount),
    } as any,
    contextItems: [],
    ...extra,
  };
}

function makeBigToolCallState(index: number, wordCount: number): ToolCallState {
  const output: ContextItem = {
    name: "Tool Result",
    description: "mock",
    content: uniqueWords(index, wordCount),
    icon: "code",
  };
  return {
    toolCallId: `tc-${index}`,
    toolCall: {
      id: `tc-${index}`,
      type: "function",
      function: { name: "run_terminal_command", arguments: "{}" },
    },
    status: "done",
    parsedArgs: {},
    output: [output],
  };
}

function makeLongHistory(count: number, wordsPerItem: number) {
  return Array.from({ length: count }, (_, i) => makeItem(i, wordsPerItem));
}

describe("selectCompactionCutoffIndex", () => {
  it("履歴が末尾予算を超える場合、末尾を残す cutoff を返す", () => {
    const history = makeLongHistory(60, 100);
    const cutoff = selectCompactionCutoffIndex({
      history,
      contextLength: 8000,
    });
    expect(cutoff).toBeGreaterThan(0);
    expect(cutoff).toBeLessThan(history.length - 1);
    // 保護末尾は最低でも最後の 1 項目
    expect(history.length - (cutoff + 1)).toBeGreaterThanOrEqual(1);
  });

  it("履歴全体が末尾予算に収まる場合、圧縮対象なしで -1 を返す", () => {
    const history = makeLongHistory(3, 5);
    const cutoff = selectCompactionCutoffIndex({
      history,
      contextLength: 128000,
    });
    expect(cutoff).toBe(-1);
  });

  it("旧 summary から新項目が少数の場合、再圧縮をスキップして -1 を返す", () => {
    const history = makeLongHistory(60, 100);
    history[history.length - 2].conversationSummary = "直前の要約";
    const cutoff = selectCompactionCutoffIndex({
      history,
      contextLength: 8000,
    });
    expect(cutoff).toBe(-1);
  });

  it("旧 summary が十分過去にある場合、再圧縮の cutoff を返す", () => {
    const history = makeLongHistory(60, 100);
    history[0].conversationSummary = "古い要約";
    const cutoff = selectCompactionCutoffIndex({
      history,
      contextLength: 8000,
    });
    expect(cutoff).toBeGreaterThan(0);
  });

  it("保護末尾単体が過大なら圧縮利得なしで -1 を返す(toolCallStates 出力も計数)", () => {
    const withOutput = makeLongHistory(60, 100);
    withOutput[withOutput.length - 1] = makeItem(withOutput.length - 1, 10, {
      message: {
        id: "assistant-big",
        role: "assistant",
        content: "",
        toolCalls: [
          {
            id: "tc-last",
            type: "function",
            function: { name: "run_terminal_command", arguments: "{}" },
          },
        ],
      } as any,
      toolCallStates: [makeBigToolCallState(999, 3000)],
    });

    expect(
      selectCompactionCutoffIndex({
        history: withOutput,
        contextLength: 8000,
      }),
    ).toBe(-1);

    // 同一規模でも末尾の tool 出力がなければ圧縮される
    const withoutOutput = makeLongHistory(60, 100);
    const withoutOutputCutoff = selectCompactionCutoffIndex({
      history: withoutOutput,
      contextLength: 8000,
    });
    expect(withoutOutputCutoff).toBeGreaterThan(0);
    // cutoff は assistant で、直後が tool result でないこと(分断防止)
    expect(withoutOutput[withoutOutputCutoff].message.role).toBe("assistant");
    expect(withoutOutput[withoutOutputCutoff + 1]?.message.role).not.toBe(
      "tool",
    );
  });

  it("token 境界が assistant+tool 連鎖に落ちる場合、連鎖を保持して assistant 境界へ寄せる", () => {
    const history = makeLongHistory(12, 100);
    // index 10 = 大きい tool 呼び出し assistant、index 11 = その tool result。
    // 末尾予算(1000)より大きく、保護末尾単体(2000)は利得判定(2400)以内。
    history[10] = {
      ...makeItem(10, 500),
      message: {
        id: "item-10",
        role: "assistant",
        content: uniqueWords(10, 500),
        toolCalls: [
          {
            id: "tc-10",
            type: "function",
            function: { name: "run_terminal_command", arguments: "{}" },
          },
        ],
      } as any,
    };
    history[11] = {
      ...makeItem(11, 1),
      message: {
        id: "item-11",
        role: "tool",
        content: "tool output",
        toolCallId: "tc-10",
      } as any,
    };

    const cutoff = selectCompactionCutoffIndex({
      history,
      contextLength: 6000,
    });

    // cutoff は 10(assistant+tool 連鎖の親)ではなく、その手前の assistant 境界
    expect(cutoff).toBe(9);
    expect(history[cutoff].message.role).toBe("assistant");
    // 保護末尾は assistant 連鎖を分断せず tool result を保持する
    expect(history[cutoff + 1]?.message.role).toBe("assistant");
  });

  it("項目数が 2 未満なら -1 を返す", () => {
    expect(
      selectCompactionCutoffIndex({
        history: [makeItem(0, 10)],
        contextLength: 8000,
      }),
    ).toBe(-1);
  });
});

describe("AUTO_COMPACT_THRESHOLD", () => {
  it("手動 UI の表示閾値(0.6)より高い", () => {
    expect(AUTO_COMPACT_THRESHOLD).toBeGreaterThan(0.6);
    expect(AUTO_COMPACT_THRESHOLD).toBeLessThan(1);
  });
});
