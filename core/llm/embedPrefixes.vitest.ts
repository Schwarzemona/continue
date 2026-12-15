// File name: embedPrefixes.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { expect, test, vi } from "vitest";

import { BaseLLM } from ".";
import type { LLMOptions } from "..";

vi.mock("../data/devdataSqlite", () => ({
  DevDataSqliteDb: { logTokensGenerated: vi.fn() },
}));

/**
 * _embed をモックして、実際にAPIに送られた文字列を捕捉する最小限の LLM。
 */
class EmbedTestLLM extends BaseLLM {
  static providerName = "embed-test";
  public capturedChunks: string[][] = [];

  constructor(options: LLMOptions) {
    super(options);
  }

  protected async _embed(chunks: string[]): Promise<number[][]> {
    this.capturedChunks.push([...chunks]);
    return chunks.map(() => [0, 1, 2]);
  }
}

test("embed applies chunk prefix for task='chunk'", async () => {
  const llm = new EmbedTestLLM({
    model: "test",
    embeddingPrefixes: { chunk: "passage: ", query: "question: " },
  });

  await llm.embed(["hello", "world"], "chunk");

  const sent = llm.capturedChunks.flat();
  expect(sent).toEqual(["passage: hello", "passage: world"]);
});

test("embed applies query prefix for task='query'", async () => {
  const llm = new EmbedTestLLM({
    model: "test",
    embeddingPrefixes: { chunk: "passage: ", query: "question: " },
  });

  await llm.embed(["what is this?"], "query");

  const sent = llm.capturedChunks.flat();
  expect(sent).toEqual(["question: what is this?"]);
});

test("embed defaults to chunk prefix when task is omitted", async () => {
  const llm = new EmbedTestLLM({
    model: "test",
    embeddingPrefixes: { chunk: "passage: ", query: "question: " },
  });

  await llm.embed(["some text"]);

  const sent = llm.capturedChunks.flat();
  expect(sent).toEqual(["passage: some text"]);
});

test("embed sends raw chunks when no prefixes are configured", async () => {
  const llm = new EmbedTestLLM({ model: "test" });

  await llm.embed(["raw content"], "query");

  const sent = llm.capturedChunks.flat();
  expect(sent).toEqual(["raw content"]);
});

test("embed truncates content so prefix+content fits maxEmbeddingChunkSize", async () => {
  const llm = new EmbedTestLLM({
    model: "test",
    maxEmbeddingChunkSize: 20,
    embeddingPrefixes: { chunk: "p: ", query: "q: " },
  });

  // 30文字のコンテンツ + 3文字プレフィックス = 33 > 20 → コンテンツは17文字に切り詰め
  const longContent = "a".repeat(30);
  await llm.embed([longContent], "chunk");

  const sent = llm.capturedChunks.flat();
  expect(sent[0]).toBe("p: " + "a".repeat(17));
  expect(sent[0].length).toBe(20);
});

test("embed does not truncate when content already fits within limit", async () => {
  const llm = new EmbedTestLLM({
    model: "test",
    maxEmbeddingChunkSize: 50,
    embeddingPrefixes: { chunk: "passage: ", query: "question: " },
  });

  const content = "short text";
  await llm.embed([content], "chunk");

  const sent = llm.capturedChunks.flat();
  expect(sent[0]).toBe("passage: short text");
});

test("embed batches respect maxEmbeddingBatchSize", async () => {
  const llm = new EmbedTestLLM({
    model: "test",
    maxEmbeddingBatchSize: 2,
  });

  await llm.embed(["a", "b", "c", "d", "e"]);

  // 5 chunks / batch size 2 → 3 batches
  expect(llm.capturedChunks.length).toBe(3);
  expect(llm.capturedChunks[0]).toEqual(["a", "b"]);
  expect(llm.capturedChunks[1]).toEqual(["c", "d"]);
  expect(llm.capturedChunks[2]).toEqual(["e"]);
});
