// File name: Gemini.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { expect, test, vi } from "vitest";
import type * as UtilModule from "../util.js";

const constructorCalls = vi.hoisted(() => ({ options: [] as unknown[] }));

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

vi.mock("@google/genai", () => {
  class MockGoogleGenAI {
    constructor(options: unknown) {
      constructorCalls.options.push(options);
    }
  }

  return { GoogleGenAI: MockGoogleGenAI };
});

import { GeminiApi } from "./Gemini.js";

interface GoogleGenAIOptionsSnapshot {
  apiKey?: string;
  httpOptions?: {
    baseUrl?: string;
    apiVersion?: string;
  };
}

function lastGoogleGenAIOptions(): GoogleGenAIOptionsSnapshot {
  const options: unknown = constructorCalls.options.at(-1);
  if (typeof options !== "object" || options === null) {
    throw new Error("GoogleGenAI コンストラクタが呼び出されていません");
  }
  return options;
}

test("GeminiApi constructor passes apiBase to GoogleGenAI httpOptions", () => {
  new GeminiApi({
    provider: "gemini",
    apiKey: "test-key",
    apiBase: "https://proxy.example.com/v1/",
  });

  const options = lastGoogleGenAIOptions();

  expect(options.apiKey).toBe("test-key");
  expect(options.httpOptions).toEqual({
    baseUrl: "https://proxy.example.com/v1/",
    apiVersion: "",
  });
});

test("GeminiApi constructor normalizes missing trailing slash for GoogleGenAI httpOptions", () => {
  new GeminiApi({
    provider: "gemini",
    apiKey: "test-key",
    apiBase: "https://proxy.example.com/v1",
  });

  const options = lastGoogleGenAIOptions();

  expect(options.httpOptions).toEqual({
    baseUrl: "https://proxy.example.com/v1/",
    apiVersion: "",
  });
});

test("GeminiApi constructor uses default apiBase when apiBase is omitted", () => {
  new GeminiApi({
    provider: "gemini",
    apiKey: "test-key",
  });

  const options = lastGoogleGenAIOptions();

  expect(options.httpOptions).toEqual({
    baseUrl: "https://generativelanguage.googleapis.com/v1/",
    apiVersion: "",
  });
});

test("GeminiApi embed parses embeddings[].values and usageMetadata", async () => {
  fetchMock.impl = () =>
    Promise.resolve(
      new Response(
        JSON.stringify({
          embeddings: [{ values: [0.1, 0.2] }, { values: [0.3, 0.4] }],
          usageMetadata: { promptTokenCount: 12, totalTokenCount: 12 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
  const api = new GeminiApi({ provider: "gemini", apiKey: "test-key" });
  const result = await api.embed({
    model: "gemini-embedding-001",
    input: ["hello", "world"],
  });
  expect(result.data.map((d) => d.embedding)).toEqual([
    [0.1, 0.2],
    [0.3, 0.4],
  ]);
  expect(result.usage).toEqual({ prompt_tokens: 12, total_tokens: 12 });
});

test("GeminiApi embed throws with API error message on error response", async () => {
  fetchMock.impl = () =>
    Promise.resolve(
      new Response(
        JSON.stringify({
          error: {
            code: 400,
            message: "API key not valid",
            status: "INVALID_ARGUMENT",
          },
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      ),
    );
  const api = new GeminiApi({ provider: "gemini", apiKey: "test-key" });
  await expect(
    api.embed({ model: "gemini-embedding-001", input: "hello" }),
  ).rejects.toThrow("API key not valid");
});
