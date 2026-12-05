import type { LLMFullCompletionOptions, ModelDescription } from "core";
import { describe, expect, it } from "vitest";
import { buildReasoningCompletionOptions } from "./streamNormalInput";

function modelFor(
  underlyingProviderName: string,
  completionOptions?: LLMFullCompletionOptions,
): ModelDescription {
  return {
    title: `${underlyingProviderName}-model`,
    model: "some-model",
    provider: underlyingProviderName,
    underlyingProviderName,
    completionOptions,
  };
}

describe("buildReasoningCompletionOptions", () => {
  it("leaves options untouched when the session has no reasoning state", () => {
    const base: LLMFullCompletionOptions = { maxTokens: 100 };
    expect(
      buildReasoningCompletionOptions(base, undefined, modelFor("anthropic")),
    ).toBe(base);
  });

  it("sends the selected effort without a token budget", () => {
    const options = buildReasoningCompletionOptions(
      {},
      true,
      modelFor("anthropic", { reasoningBudgetTokens: 2048 }),
      "max",
    );
    expect(options.reasoningEffort).toBe("max");
    expect(options.reasoningBudgetTokens).toBeUndefined();
  });

  it("keeps reasoning on without an effort for the core default", () => {
    const options = buildReasoningCompletionOptions(
      {},
      true,
      modelFor("openai"),
      undefined,
    );
    expect(options.reasoning).toBe(true);
    expect(options.reasoningEffort).toBeUndefined();
    expect(options.reasoningBudgetTokens).toBeUndefined();
  });

  it("falls back to the token budget for providers without effort support", () => {
    const options = buildReasoningCompletionOptions(
      {},
      true,
      modelFor("deepseek"),
      "max",
    );
    expect(options.reasoningEffort).toBeUndefined();
    expect(options.reasoningBudgetTokens).toBe(2048);
  });

  it("never sends a token budget to ollama", () => {
    const options = buildReasoningCompletionOptions(
      {},
      true,
      modelFor("ollama"),
    );
    expect(options.reasoning).toBe(true);
    expect(options.reasoningBudgetTokens).toBeUndefined();
  });

  it("turns reasoning off without effort or budget", () => {
    const options = buildReasoningCompletionOptions(
      {},
      false,
      modelFor("anthropic"),
      "high",
    );
    expect(options.reasoning).toBe(false);
    expect(options.reasoningEffort).toBeUndefined();
    expect(options.reasoningBudgetTokens).toBeUndefined();
  });
});
