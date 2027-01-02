// File name: AnthropicNonStream.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { expect, test, vi } from "vitest";
import type * as UtilModule from "../util.js";

const fetchMock = vi.hoisted(() => ({
  impl: undefined as
    ((url: unknown, init: unknown) => Promise<Response>) | undefined,
}));

vi.mock("../util.js", async (importOriginal) => {
  const actual = await importOriginal<typeof UtilModule>();
  return {
    ...actual,
    customFetch: () => (url: unknown, init: unknown) => {
      if (!fetchMock.impl) {
        throw new Error("fetchMock.impl が設定されていません");
      }
      return fetchMock.impl(url, init);
    },
  };
});

import { AnthropicApi } from "./Anthropic.js";

function makeApi(): AnthropicApi {
  return new AnthropicApi({ provider: "anthropic", apiKey: "test-key" });
}

const body = {
  model: "claude-sonnet-4-20250514",
  messages: [{ role: "user" as const, content: "hello" }],
};

test("chatCompletionNonStream throws on error response instead of returning empty completion", async () => {
  fetchMock.impl = () =>
    Promise.resolve(
      new Response(
        JSON.stringify({
          type: "error",
          error: { type: "authentication_error", message: "invalid x-api-key" },
        }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      ),
    );
  await expect(
    makeApi().chatCompletionNonStream(body, new AbortController().signal),
  ).rejects.toThrow(/401.*invalid x-api-key/);
});

test("chatCompletionNonStream returns empty completion on 499", async () => {
  fetchMock.impl = () => Promise.resolve(new Response(null, { status: 499 }));
  const result = await makeApi().chatCompletionNonStream(
    body,
    new AbortController().signal,
  );
  expect(result.choices[0]?.message.content).toBeNull();
});

test("chatCompletionNonStream parses successful response", async () => {
  fetchMock.impl = () =>
    Promise.resolve(
      new Response(
        JSON.stringify({
          id: "msg_1",
          content: [{ type: "text", text: "hi" }],
          usage: { input_tokens: 3, output_tokens: 1 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
  const result = await makeApi().chatCompletionNonStream(
    body,
    new AbortController().signal,
  );
  expect(result.choices[0]?.message.content).toBe("hi");
  expect(result.usage?.total_tokens).toBe(4);
});
