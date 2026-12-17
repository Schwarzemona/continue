// File name: readFileTail.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { expect, test } from "vitest";
import type { ILLM, ToolExtras } from "../..";
import { readFileTailImpl } from "./readFileTail";

// LlamaAsyncEncoder の worker pool はテスト環境で MODULE_NOT_FOUND になるため、
// IS_BINARY 経路(同期 encoder)を通して js-tiktoken の結果を使う
process.env.IS_BINARY = "1";

function makeExtras(content: string, chatModel: ILLM | null = null) {
  return {
    ide: {
      getWorkspaceDirs: async () => ["file:///w"],
      fileExists: async () => true,
      readFile: async () => content,
    },
    config: { selectedModelByRole: { chat: chatModel } },
  } as unknown as ToolExtras;
}

const TEN_LINES = Array.from({ length: 10 }, (_, i) => `l${i + 1}`).join("\n");

test("readFileTailImpl returns the last N lines with the actual line range", async () => {
  const result = await readFileTailImpl(
    { filepath: "f.log", lines: 3 },
    makeExtras(TEN_LINES),
  );

  expect(result).toHaveLength(1);
  expect(result[0].content).toBe("l8\nl9\nl10");
  expect(result[0].name).toBe("f.log (8-10)");
  expect(result[0].description).toBe("f.log (lines 8-10 / 全10行)");
});

test("readFileTailImpl returns the whole file when lines exceeds its length", async () => {
  const result = await readFileTailImpl(
    { filepath: "f.log", lines: 100 },
    makeExtras(TEN_LINES),
  );

  expect(result[0].content).toBe(TEN_LINES);
  expect(result[0].name).toBe("f.log (1-10)");
  expect(result[0].description).toBe("f.log (lines 1-10 / 全10行)");
});

test("readFileTailImpl rejects lines below 1", async () => {
  await expect(
    readFileTailImpl({ filepath: "f.log", lines: 0 }, makeExtras("a\nb")),
  ).rejects.toThrow("linesは1以上である必要があります");
});

test("readFileTailImpl throws FileTooLarge when the tail exceeds the read budget", async () => {
  // contextLength/10 = 1 トークンのモデルでは、末尾の数行でも上限超過で throw する
  const tinyModel = { contextLength: 10, title: "gpt-4o" } as unknown as ILLM;

  await expect(
    readFileTailImpl(
      { filepath: "f.log", lines: 3 },
      makeExtras(TEN_LINES, tinyModel),
    ),
  ).rejects.toThrow(/より大きいです/);
});
