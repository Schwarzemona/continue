// File name: Gemini.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { expect, test, vi } from "vitest";

const constructorCalls = vi.hoisted(() => ({ options: [] as unknown[] }));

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
