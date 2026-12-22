// File name: useLLMLog.test.ts
// © 2026 Schwarzemona All rights reserved.
import type {
  LLMInteractionItem,
  LLMInteractionMessage,
  ToolCallDelta,
} from "core";
import { expect, test } from "vitest";
import { appendItemsToLLMLog, type LLMLog } from "./useLLMLog";

const INTERACTION_ID = "interaction-1";

function emptyLog(): LLMLog {
  return {
    loading: false,
    interactions: new Map(),
    order: [],
  };
}

function toolCallMessage(
  timestamp: number,
  toolCalls: ToolCallDelta[],
): LLMInteractionMessage {
  return {
    kind: "message",
    interactionId: INTERACTION_ID,
    timestamp,
    message: { role: "assistant", content: "", toolCalls },
  };
}

function textMessage(timestamp: number, content: string): LLMInteractionItem {
  return {
    kind: "message",
    interactionId: INTERACTION_ID,
    timestamp,
    message: { role: "assistant", content },
  };
}

function flatResults(
  log: LLMLog,
): (LLMInteractionMessage | { kind: string })[] {
  return (log.interactions.get(INTERACTION_ID)?.results ?? []).flat();
}

/**
 * assistant/thinkingメッセージの toolCalls を型安全に取り出す。
 */
function toolCallsOf(item: LLMInteractionMessage): ToolCallDelta[] | undefined {
  if (item.message.role === "assistant" || item.message.role === "thinking") {
    return item.message.toolCalls;
  }
  return undefined;
}

test("appendItemsToLLMLogは連続するtool call deltaメッセージを1アイテムへ統合する", () => {
  // ログ画面で「ツール呼び出し」がdeltaごとに個別チャンク表示される問題の再現
  const deltas: ToolCallDelta[] = [
    {
      id: "call_1f6db2b2fd9242c998cec10f",
      type: "function",
      function: { name: "git_log", arguments: "" },
    },
    { function: { arguments: "{" } },
    { function: { arguments: '"filepath":' } },
    { function: { arguments: '"a.md"' } },
    { function: { arguments: "}" } },
  ];

  let log = emptyLog();
  deltas.forEach((delta, i) => {
    log = appendItemsToLLMLog(log, [toolCallMessage(1000 + i, [delta])]);
  });

  const results = flatResults(log);
  expect(results.length).toBe(1);

  const merged = results[0] as LLMInteractionMessage;
  expect(toolCallsOf(merged)).toEqual([
    {
      id: "call_1f6db2b2fd9242c998cec10f",
      type: "function",
      function: { name: "git_log", arguments: '{"filepath":"a.md"}' },
    },
  ]);
  // 統合後のtimestampは最初のdelta時点のまま(初トークン時刻などの集計を守る)
  expect(merged.timestamp).toBe(1000);
});

test("appendItemsToLLMLogはロールが異なる場合は統合しない", () => {
  let log = emptyLog();
  log = appendItemsToLLMLog(log, [
    toolCallMessage(1000, [
      {
        id: "call_1",
        type: "function",
        function: { name: "read_file", arguments: "" },
      },
    ]),
  ]);
  log = appendItemsToLLMLog(log, [
    {
      kind: "message",
      interactionId: INTERACTION_ID,
      timestamp: 1001,
      message: {
        role: "thinking",
        content: "",
        toolCalls: [{ function: { arguments: "{" } }],
      },
    },
  ]);

  expect(flatResults(log).length).toBe(2);
});

test("appendItemsToLLMLogはtool callを含まない直前メッセージへは統合しない", () => {
  let log = emptyLog();
  log = appendItemsToLLMLog(log, [textMessage(1000, "こんにちは")]);
  log = appendItemsToLLMLog(log, [
    toolCallMessage(1001, [
      {
        id: "call_1",
        type: "function",
        function: { name: "ls", arguments: "{}" },
      },
    ]),
  ]);

  const results = flatResults(log);
  expect(results.length).toBe(2);
});

test("appendItemsToLLMLogは最終グループが満杯でも統合できる", () => {
  // テキストメッセージ31件+tool callメッセージ1件で最終グループを
  // MAX_GROUP_LENGTH(32)ちょうどまで満たす
  let log = emptyLog();
  for (let i = 0; i < 31; i++) {
    log = appendItemsToLLMLog(log, [textMessage(1000 + i, `t${i}`)]);
  }
  log = appendItemsToLLMLog(log, [
    toolCallMessage(1100, [
      {
        id: "call_1",
        type: "function",
        function: { name: "git_log", arguments: "{" },
      },
    ]),
  ]);

  let groups = log.interactions.get(INTERACTION_ID)!.results;
  expect(groups.length).toBe(1);
  expect(groups[0].length).toBe(32);

  // 満杯グループ内でも次のdeltaが最後のアイテムへ統合される
  log = appendItemsToLLMLog(log, [
    toolCallMessage(2000, [{ function: { arguments: "}" } }]),
  ]);

  groups = log.interactions.get(INTERACTION_ID)!.results;
  expect(groups.length).toBe(1);
  expect(groups[0].length).toBe(32);

  const merged = groups[0][31] as LLMInteractionMessage;
  expect(toolCallsOf(merged)?.[0].function?.arguments).toBe("{}");
});

test("appendItemsToLLMLogは統合時に古いlogの状態を書き換えない", () => {
  let oldLog = emptyLog();
  oldLog = appendItemsToLLMLog(oldLog, [
    toolCallMessage(1000, [
      {
        id: "call_1",
        type: "function",
        function: { name: "git_log", arguments: "{" },
      },
    ]),
  ]);

  const oldInteraction = oldLog.interactions.get(INTERACTION_ID)!;
  const oldGroup = oldInteraction.results[0];
  const oldItem = oldGroup[0] as LLMInteractionMessage;

  const newLog = appendItemsToLLMLog(oldLog, [
    toolCallMessage(1001, [{ function: { arguments: "}" } }]),
  ]);

  // 古いlogは完全に不変
  expect(oldLog.interactions.get(INTERACTION_ID)).toBe(oldInteraction);
  expect(oldInteraction.results[0]).toBe(oldGroup);
  expect(oldGroup.length).toBe(1);
  expect(oldGroup[0]).toBe(oldItem);
  expect(toolCallsOf(oldItem)?.[0].function?.arguments).toBe("{");

  // 新しいlog側のみ統合されている
  const newGroups = newLog.interactions.get(INTERACTION_ID)!.results;
  expect(newGroups.length).toBe(1);
  expect(newGroups[0].length).toBe(1);
  const merged = newGroups[0][0] as LLMInteractionMessage;
  expect(toolCallsOf(merged)?.[0].function?.arguments).toBe("{}");
});
