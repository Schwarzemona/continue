// File name: readFileLimit.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { expect, test } from "vitest";
import type { ILLM } from "../..";
import { countTokensAsync } from "../../llm/countTokens";
import { throwIfFileExceedsReadTokenLimit } from "./readFileLimit";

// LlamaAsyncEncoder の worker pool はテスト環境で MODULE_NOT_FOUND になるため、
// IS_BINARY 経路(同期 encoder)を通して js-tiktoken の結果を使う
process.env.IS_BINARY = "1";

const CONTENT = Array.from(
  { length: 200 },
  (_, i) => `line ${i} of contents`,
).join("\n");

function makeModel(contextLength: number): ILLM {
  return { contextLength, title: "gpt-4o" } as unknown as ILLM;
}

test("throwIfFileExceedsReadTokenLimit は contextLength の 1/10 ちょうどで通過する", async () => {
  const tokens = await countTokensAsync(CONTENT, "gpt-4o");

  await expect(
    throwIfFileExceedsReadTokenLimit(CONTENT, makeModel(tokens * 10)),
  ).resolves.toBeUndefined();
});

test("throwIfFileExceedsReadTokenLimit は 1/10 超過で実測値と上限を文言に出す", async () => {
  const tokens = await countTokensAsync(CONTENT, "gpt-4o");

  await expect(
    throwIfFileExceedsReadTokenLimit(CONTENT, makeModel(tokens * 10 - 10)),
  ).rejects.toThrow(`${tokens}トークンと制限の${tokens - 1}トークン`);
});

test("throwIfFileExceedsReadTokenLimit はモデル未選択では検査しない", async () => {
  await expect(
    throwIfFileExceedsReadTokenLimit(CONTENT, null),
  ).resolves.toBeUndefined();
});
