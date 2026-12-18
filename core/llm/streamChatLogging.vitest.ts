// File name: streamChatLogging.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import type { BaseLlmApi } from "@continuedev/openai-adapters";
import { describe, expect, it, vi } from "vitest";

import { BaseLLM } from ".";
import type {
  ChatMessage,
  LLMInteractionItem,
  LLMInteractionStartChat,
  LLMOptions,
  Tool,
} from "..";
import MockLLM from "./llms/Mock";
import { LLMLogger } from "./logger";

// トークン消費の記録はログ検証と無関係なので、sqlite への書き込みを避ける
vi.mock("../data/devdataSqlite", () => ({
  DevDataSqliteDb: { logTokensGenerated: vi.fn() },
}));

// 内部専用フィールド(displayTitle, systemMessageDescription)を含むツール
const internalTool: Tool = {
  type: "function",
  function: {
    name: "grep_search",
    description: "Search file contents",
    parameters: {
      type: "object",
      properties: { query: { type: "string", description: "Pattern" } },
    },
  },
  displayTitle: "Grep Search",
  readonly: true,
  group: "find",
  systemMessageDescription: {
    prefix: 'To search, write ```json title="grep_search" {"query": ',
    exampleArgs: [["query", "TODO"]],
  },
};

const duplicateTool: Tool = { ...internalTool, displayTitle: "Grep Search 2" };

const testMessages: ChatMessage[] = [{ role: "user", content: "hello" }];

/** openaiAdapter を経由して chat/completions を送信する経路 */
class AdapterChatLLM extends BaseLLM {
  static providerName = "openai";

  constructor(options: LLMOptions) {
    super(options);
    this.templateMessages = undefined;
    this.useOpenAIAdapterFor = ["*"];
    this.openaiAdapter = {
      chatCompletionStream: () =>
        (async function* () {
          yield {
            id: "test-response",
            choices: [{ index: 0, delta: { content: "hi" } }],
          };
        })(),
    } as unknown as BaseLlmApi;
  }
}

function startChatsOf(items: LLMInteractionItem[]): LLMInteractionStartChat[] {
  return items.filter(
    (item): item is LLMInteractionStartChat => item.kind === "startChat",
  );
}

async function collectStream(llm: BaseLLM, tools: Tool[]) {
  const logger = new LLMLogger();
  const items: LLMInteractionItem[] = [];
  logger.onLogItem((item) => items.push(item));

  llm.logger = logger;
  for await (const chunk of llm.streamChat(
    testMessages,
    new AbortController().signal,
    {
      tools,
    },
  )) {
    // chunk 自体は使わず、最後まで消費して logger にアイテムを収集する
  }

  return items;
}

describe("streamChat の startChat ログ", () => {
  it("openaiAdapter 経路では startChat が1回だけ発行される", async () => {
    const llm = new AdapterChatLLM({
      model: "test-model",
      apiBase: "https://api.test-api-dummy.com/v1/",
      apiKey: "test-key",
    });

    const items = await collectStream(llm, [internalTool]);

    expect(startChatsOf(items)).toHaveLength(1);
  });

  it("設定ログには内部 Tool ではなくツール名のみが残る", async () => {
    const llm = new AdapterChatLLM({
      model: "test-model",
      apiBase: "https://api.test-api-dummy.com/v1/",
      apiKey: "test-key",
    });

    const [start] = startChatsOf(await collectStream(llm, [internalTool]));

    expect(start.options.tools).toBeUndefined();
    expect(JSON.stringify(start.options)).not.toContain(
      "systemMessageDescription",
    );
    expect(start.toolNames).toEqual(["grep_search"]);
  });

  it("requestBody には実際に送信する形のツールのみが含まれる", async () => {
    const llm = new AdapterChatLLM({
      model: "test-model",
      apiBase: "https://api.test-api-dummy.com/v1/",
      apiKey: "test-key",
    });

    const [start] = startChatsOf(await collectStream(llm, [internalTool]));
    const body = start.requestBody as {
      tools: { type: string; function: Record<string, unknown> }[];
      stream?: boolean;
    };

    expect(body.tools).toHaveLength(1);
    expect(Object.keys(body.tools[0])).toEqual(["type", "function"]);
    expect(body.tools[0].function.name).toBe("grep_search");
    expect(body.stream).toBe(true);

    const serializedBody = JSON.stringify(start.requestBody);
    expect(serializedBody).not.toContain("systemMessageDescription");
    expect(serializedBody).not.toContain("displayTitle");
  });

  it("openaiAdapter を使わない経路では requestBody を記録しない", async () => {
    const llm = new MockLLM({ model: "mock-model" });

    const items = await collectStream(llm, [internalTool]);
    const starts = startChatsOf(items);

    expect(starts).toHaveLength(1);
    expect(starts[0].requestBody).toBeUndefined();
    expect(starts[0].toolNames).toEqual(["grep_search"]);
    expect(starts[0].options.tools).toBeUndefined();
  });

  it("同名ツールが多重登録されていればツール名に回数が残る", async () => {
    const llm = new AdapterChatLLM({
      model: "test-model",
      apiBase: "https://api.test-api-dummy.com/v1/",
      apiKey: "test-key",
    });

    const [start] = startChatsOf(
      await collectStream(llm, [internalTool, duplicateTool]),
    );

    expect(start.toolNames).toEqual(["grep_search", "grep_search"]);
  });
});
