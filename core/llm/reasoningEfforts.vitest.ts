// File name: reasoningEfforts.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { describe, expect, test } from "vitest";
import type { LLMFullCompletionOptions, ModelDescription } from "../index.js";
import {
  getSupportedReasoningEfforts,
  resolveReasoningEffort,
} from "./reasoningEfforts.js";

function modelFor(underlyingProviderName: string): ModelDescription {
  return {
    title: `${underlyingProviderName}-model`,
    provider: underlyingProviderName,
    underlyingProviderName,
    model: "some-model",
  };
}

describe("getSupportedReasoningEfforts", () => {
  test("Anthropic accepts xhigh and max but not minimal", () => {
    const efforts = getSupportedReasoningEfforts(modelFor("anthropic"));
    expect(efforts).not.toContain("minimal");
    expect(efforts).toContain("xhigh");
    expect(efforts).toContain("max");
  });

  test("OpenAI accepts minimal through max", () => {
    expect(getSupportedReasoningEfforts(modelFor("openai"))).toEqual([
      "minimal",
      "low",
      "medium",
      "high",
      "xhigh",
      "max",
    ]);
  });

  test("Gemini accepts xhigh but not max", () => {
    const efforts = getSupportedReasoningEfforts(modelFor("gemini"));
    expect(efforts).toContain("minimal");
    expect(efforts).toContain("xhigh");
    expect(efforts).not.toContain("max");
  });

  test("llama.cpp accepts minimal through max", () => {
    expect(getSupportedReasoningEfforts(modelFor("llama.cpp"))).toEqual([
      "minimal",
      "low",
      "medium",
      "high",
      "xhigh",
      "max",
    ]);
  });

  test("providers without effort support get an empty list", () => {
    expect(getSupportedReasoningEfforts(undefined)).toEqual([]);
  });
});

describe("resolveReasoningEffort", () => {
  test("keeps the medium default when reasoning is on without an effort", () => {
    const options: LLMFullCompletionOptions = { reasoning: true };
    expect(resolveReasoningEffort(options)).toBe("medium");
  });

  test("prefers the configured effort", () => {
    const options: LLMFullCompletionOptions = {
      reasoning: true,
      reasoningEffort: "xhigh",
    };
    expect(resolveReasoningEffort(options)).toBe("xhigh");
  });

  test("sends nothing when reasoning is off", () => {
    const options: LLMFullCompletionOptions = {
      reasoning: false,
      reasoningEffort: "max",
    };
    expect(resolveReasoningEffort(options)).toBeUndefined();
  });
});
