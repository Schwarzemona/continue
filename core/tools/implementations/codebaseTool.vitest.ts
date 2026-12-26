// File name: codebaseTool.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { beforeEach, expect, test, vi } from "vitest";
import type { ToolExtras } from "../..";

const { retrieveMock } = vi.hoisted(() => ({ retrieveMock: vi.fn() }));

vi.mock("../../context/retrieval/retrieval", () => ({
  retrieveContextItemsFromEmbeddings: retrieveMock,
}));

// vi.mock は import 文より前に hoist されるため、通常の import で良い
import { codebaseToolImpl } from "./codebaseTool";

function makeExtras(): ToolExtras {
  return {
    config: { selectedModelByRole: { embed: undefined, rerank: undefined } },
    ide: {},
    llm: {},
    fetch: vi.fn(),
  } as unknown as ToolExtras;
}

const INSTRUCTIONS_ITEM = {
  name: "Instructions",
  description: "Instructions",
  content: "以下の質問に関連があるファイルは上記です。",
  hidden: true,
};

beforeEach(() => {
  retrieveMock.mockReset();
});

test("codebaseToolImpl aggregates file results into a single uri-less item", async () => {
  retrieveMock.mockResolvedValue([
    INSTRUCTIONS_ITEM,
    {
      name: "util.ts (1-10)",
      description: "core/util.ts",
      content: "core/util.ts",
      uri: { type: "file", value: "file:///w/core/util.ts" },
    },
    {
      name: "index.ts",
      description: "core/index.ts",
      content: "core/index.ts",
      uri: { type: "file", value: "file:///w/core/index.ts" },
    },
  ]);

  const results = await codebaseToolImpl({ query: "foo" }, makeExtras());

  // uri が無いことで openContextItem の仮想ファイル経路 (showVirtualFile) を通る。
  // content は assistant へ渡る tool result (output[].content の \n 結合) と同一。
  expect(results).toHaveLength(1);
  expect(results[0].content).toBe("core/util.ts\ncore/index.ts");
  expect(results[0].uri).toBeUndefined();
});

test("codebaseToolImpl reports no results when retrieval finds no file", async () => {
  retrieveMock.mockResolvedValue([
    { ...INSTRUCTIONS_ITEM, content: "結果が見つかりませんでした" },
  ]);

  const results = await codebaseToolImpl({ query: "foo" }, makeExtras());

  expect(results).toHaveLength(1);
  expect(results[0].content).toContain(
    "クエリ「foo」に関連ファイルが見つかりませんでした",
  );
  expect(results[0].uri).toBeUndefined();
});

test("codebaseToolImpl reports retrieval failures without a file uri", async () => {
  retrieveMock.mockRejectedValue(new Error("index unavailable"));

  const results = await codebaseToolImpl({ query: "foo" }, makeExtras());

  expect(results).toHaveLength(1);
  expect(results[0].content).toContain("コードベースの検索に失敗しました");
  expect(results[0].uri).toBeUndefined();
});
