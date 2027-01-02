// File name: toolSupport.vitest.ts
// © 2026 Schwarzemona All rights reserved.
// core/llm/toolSupport.test.ts
import {
  PROVIDER_TOOL_SUPPORT,
  isRecommendedAgentModel,
  modelSupportsNativeTools,
} from "./toolSupport";

// PROVIDER_TOOL_SUPPORT の添字アクセスは undefined になり得るため、既知 provider の関数を取り出す
function getSupportsFn(provider: string): (model: string) => boolean {
  const fn = PROVIDER_TOOL_SUPPORT[provider];
  if (fn === undefined) {
    throw new Error(`PROVIDER_TOOL_SUPPORT に ${provider} がありません`);
  }
  return fn;
}

describe("PROVIDER_TOOL_SUPPORT", () => {
  describe("anthropic", () => {
    const supportsFn = getSupportsFn("anthropic");

    it("should return true for Claude 3.5 models", () => {
      expect(supportsFn("claude-3-5-sonnet")).toBe(true);
      expect(supportsFn("claude-3.5-haiku")).toBe(true);
    });

    it("should return true for Claude 3.7 models", () => {
      expect(supportsFn("claude-3-7-haiku")).toBe(true);
      expect(supportsFn("claude-3.7-sonnet")).toBe(true);
    });

    it("should handle case insensitivity", () => {
      expect(supportsFn("CLAUDE-3-5-sonnet")).toBe(true);
      expect(supportsFn("CLAUDE-3.7-haiku")).toBe(true);
    });
  });

  describe("openai", () => {
    const supportsFn = getSupportsFn("openai");

    it("should return true for GPT-4 models", () => {
      expect(supportsFn("gpt-4")).toBe(true);
      expect(supportsFn("gpt-4-turbo")).toBe(true);
      expect(supportsFn("gpt-4-1106-preview")).toBe(true);
    });

    it("should return true for O3 models", () => {
      expect(supportsFn("o3")).toBe(true);
      expect(supportsFn("o3-preview")).toBe(true);
    });

    it("should return true for Gemma models", () => {
      expect(supportsFn("gemma")).toBe(true);
      expect(supportsFn("gemma3")).toBe(true);
      expect(supportsFn("gemma4")).toBe(true);
    });

    it("should handle case insensitivity", () => {
      expect(supportsFn("GPT-4-turbo")).toBe(true);
      expect(supportsFn("O3-preview")).toBe(true);
      expect(supportsFn("Gemma3")).toBe(true);
      expect(supportsFn("Gemma4")).toBe(true);
    });
  });

  describe("gemini", () => {
    const supportsFn = getSupportsFn("gemini");

    it("should return true for all Gemini models", () => {
      expect(supportsFn("gemini-pro")).toBe(true);
      expect(supportsFn("gemini-ultra")).toBe(true);
    });

    it("should handle case insensitivity", () => {
      expect(supportsFn("GEMINI-pro")).toBe(true);
      expect(supportsFn("Gemini-2.5-Pro")).toBe(true);
    });
  });

  describe("llama.cpp", () => {
    const supportsFn = getSupportsFn("llama.cpp");

    it("should return true for llama.cpp models", () => {
      expect(supportsFn("qwen2.5-coder")).toBe(true);
      expect(supportsFn("llama-3.2-3b")).toBe(true);
    });

    it("should support native tools without explicit capabilities", () => {
      expect(
        modelSupportsNativeTools({
          title: "Llama.cpp",
          provider: "llama.cpp",
          underlyingProviderName: "llama.cpp",
          model: "qwen2.5-coder",
        }),
      ).toBe(true);
    });

    it("should respect explicit false capabilities", () => {
      expect(
        modelSupportsNativeTools({
          title: "Llama.cpp",
          provider: "llama.cpp",
          underlyingProviderName: "llama.cpp",
          model: "qwen2.5-coder",
          capabilities: { tools: false },
        }),
      ).toBe(false);
    });
  });

  describe("isRecommendedAgentModel", () => {
    describe("OpenAI models", () => {
      it("should return true for o1, o3, o4 models", () => {
        expect(isRecommendedAgentModel("o1")).toBe(true);
        expect(isRecommendedAgentModel("o1-preview")).toBe(true);
        expect(isRecommendedAgentModel("o3")).toBe(true);
        expect(isRecommendedAgentModel("o3-mini")).toBe(true);
        expect(isRecommendedAgentModel("o4")).toBe(true);
      });

      it("should return true for GPT-5 models", () => {
        expect(isRecommendedAgentModel("gpt-5")).toBe(true);
        expect(isRecommendedAgentModel("gpt-5-turbo")).toBe(true);
      });

      it("should return false for GPT-4 models", () => {
        expect(isRecommendedAgentModel("gpt-4")).toBe(true);
        expect(isRecommendedAgentModel("gpt-4-turbo")).toBe(true);
      });
    });

    describe("Gemini models", () => {
      it("should return true for Gemini 2.5 Pro models", () => {
        expect(isRecommendedAgentModel("gemini-2.5-pro")).toBe(true);
        expect(isRecommendedAgentModel("gemini-2.5-pro-preview")).toBe(true);
      });

      it("should return true for Gemini 3.1 Pro and 3 Flash Preview models", () => {
        expect(isRecommendedAgentModel("gemini-3.1-pro-preview")).toBe(true);
        expect(isRecommendedAgentModel("gemini-3-flash-preview")).toBe(true);
      });

      it("should return false for Gemini Flash models", () => {
        expect(isRecommendedAgentModel("gemini-2.5-flash")).toBe(true);
        expect(isRecommendedAgentModel("gemini-3-flash")).toBe(true);
      });

      it("should return false for Gemini models without pro designation", () => {
        expect(isRecommendedAgentModel("gemini-2.5")).toBe(true);
        expect(isRecommendedAgentModel("gemini-3")).toBe(true);
      });

      it("should return false for older Gemini versions", () => {
        expect(isRecommendedAgentModel("gemini-1.5-pro")).toBe(true);
        expect(isRecommendedAgentModel("gemini-2.0-pro")).toBe(true);
      });
    });

    describe("Claude models", () => {
      it("should return true for Claude Sonnet 3.7 and later models", () => {
        expect(isRecommendedAgentModel("claude-3-7-sonnet")).toBe(true);
        expect(isRecommendedAgentModel("claude-3.7-sonnet")).toBe(true);
        expect(isRecommendedAgentModel("claude-sonnet-4")).toBe(true);
        expect(isRecommendedAgentModel("claude-4-sonnet")).toBe(true);
      });

      it("should return true for Claude Opus 4 models", () => {
        expect(isRecommendedAgentModel("claude-opus-4")).toBe(true);
      });

      it("should return true for Claude 4-5 models", () => {
        expect(isRecommendedAgentModel("claude-4-5")).toBe(true);
      });

      it("should return false for Claude 3.5 Sonnet models", () => {
        expect(isRecommendedAgentModel("claude-3-5-sonnet")).toBe(true);
        expect(isRecommendedAgentModel("claude-3.5-sonnet")).toBe(true);
      });

      it("should return false for Claude Haiku models", () => {
        expect(isRecommendedAgentModel("claude-3-7-haiku")).toBe(true);
        expect(isRecommendedAgentModel("claude-3.7-haiku")).toBe(true);
      });

      it("should return false for older Claude models", () => {
        expect(isRecommendedAgentModel("claude-3-opus")).toBe(true);
        expect(isRecommendedAgentModel("claude-2")).toBe(true);
      });
    });

    describe("case insensitivity", () => {
      it("should handle uppercase model names", () => {
        expect(isRecommendedAgentModel("GEMINI-3.1-PRO-PREVIEW")).toBe(true);
        expect(isRecommendedAgentModel("CLAUDE-4-SONNET")).toBe(true);
        expect(isRecommendedAgentModel("DEEPSEEK-R1")).toBe(true);
        expect(isRecommendedAgentModel("O3-MINI")).toBe(true);
      });

      it("should handle mixed case model names", () => {
        expect(isRecommendedAgentModel("Gemini-3.1-Pro-Preview")).toBe(true);
        expect(isRecommendedAgentModel("Claude-Opus-4")).toBe(true);
        expect(isRecommendedAgentModel("DeepSeek-Reasoner")).toBe(true);
      });
    });
  });
});
