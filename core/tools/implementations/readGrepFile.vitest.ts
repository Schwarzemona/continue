// File name: readGrepFile.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { expect, test } from "vitest";
import type { ILLM, ToolExtras } from "../..";
import { readGrepFileImpl } from "./readGrepFile";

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

test("readGrepFileImpl returns matching lines with 1-based line numbers", async () => {
  const extras = makeExtras("a\nfoo\nb\nfoo bar\nc");

  const result = await readGrepFileImpl(
    { filepath: "f.ts", pattern: "foo" },
    extras,
  );

  expect(result).toHaveLength(1);
  expect(result[0].content).toBe("2: foo\n4: foo bar");
  expect(result[0].description).toBe("一致した行 (2件)");
});

test("readGrepFileImpl reports an error item for an invalid regex", async () => {
  const extras = makeExtras("a");

  const result = await readGrepFileImpl(
    { filepath: "f.ts", pattern: "(" },
    extras,
  );

  expect(result[0].name).toBe("検索エラー");
});

test("readGrepFileImpl reports when nothing matches", async () => {
  const extras = makeExtras("a\nb");

  const result = await readGrepFileImpl(
    { filepath: "f.ts", pattern: "zzz" },
    extras,
  );

  expect(result[0].content).toBe("一致する項目が見つかりませんでした");
});

test("readGrepFileImpl throws FileTooLarge when matches exceed the read budget", async () => {
  // pattern "." は全行一致。上限 1 トークンなら read_file と同じ budget 制約で throw され、
  // grep_file と違い content を返すツールでも抜け道にならないことを検証する
  const tinyModel = { contextLength: 10, title: "gpt-4o" } as unknown as ILLM;
  const extras = makeExtras(
    Array.from({ length: 50 }, (_, i) => `l${i}`).join("\n"),
    tinyModel,
  );

  await expect(
    readGrepFileImpl({ filepath: "f.ts", pattern: "." }, extras),
  ).rejects.toThrow(/より大きいです/);
});
