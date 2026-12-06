// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { describe, expect, it, test } from "vitest";
import { autodetectTemplateType, modelSupportsNextEdit } from "./autodetect";

test("autodetectTemplateType returns undefined for models that don't need templates", () => {
  for (const model of [
    "gpt-4",
    "gpt-3.5-turbo",
    "GPT-4",
    "gpt-4-turbo-preview",
    "command-r",
    "aya-23",
    "chat-bison",
    "pplx-70b",
    "gemini-pro",
    "grok-beta",
    "moonshot-v1",
    "kimi-k2",
    "mercury-chat",
    "glm-4.6",
    "o3-mini",
    "o4",
    "gpt-llama",
  ]) {
    expect(autodetectTemplateType(model)).toBe(undefined);
  }
});

test("autodetectTemplateType returns 'chatml' for all other models (templates are unified to ChatML in this fork)", () => {
  for (const model of [
    "llama3",
    "llama-3:70b",
    "LLAMA3",
    "llama2",
    "codellama-70b",
    "llava-v1.6",
    "tinyllama",
    "xwin-coder",
    "dolphin-2.1",
    "gemma-7b",
    "microsoft-phi2",
    "phind-codellama",
    "zephyr-7b",
    "alpaca",
    "wizardlm",
    "mistral-7b-instruct-v0.1",
    "deepseek-coder",
    "hermes-2-pro",
    "openchat",
    "neural-chat",
    "granite-code",
    "unknown-model",
    "",
  ]) {
    expect(autodetectTemplateType(model)).toBe("chatml");
  }
});

test("autodetectTemplateType returns 'none' for models sent through APIs that handle formatting", () => {
  // Claude: Messages API / Nova: Converse API / Codestral: 模板不要
  for (const model of [
    "claude",
    "Claude",
    "CLAUDE",
    "claude-3-opus-20240229",
    "claude-sonnet-4-20250514",
    "codestral-22b",
    "nova-pro",
    "amazon-nova-premier",
  ]) {
    expect(autodetectTemplateType(model)).toBe("none");
  }
});

test("autodetectTemplateType ignores model families that are no longer distinguished", () => {
  // 旧実装で個別のテンプレート名を返していたモデルも、ChatML に統一される
  for (const model of [
    "alpaca",
    "Wizard",
    "Mixtral",
    "DeepSeek",
    "Ninja",
    "intel-neural-chat",
    "granite2:8b",
  ]) {
    expect(autodetectTemplateType(model)).toBe("chatml");
  }
});

test("autodetectTemplateType keeps precedence between the three classes", () => {
  // どのモデルも undefined > none > chatml の順で分類される
  expect(autodetectTemplateType("gpt-llama")).toBe(undefined);
  expect(autodetectTemplateType("gpt-4-claude")).toBe(undefined);
  expect(autodetectTemplateType("mistral-nova")).toBe("none");
});

describe("modelSupportsNextEdit", () => {
  describe("when capabilities.nextEdit is defined", () => {
    it("should return true when capabilities.nextEdit is true", () => {
      expect(
        modelSupportsNextEdit(
          {
            nextEdit: true,
          },
          "any-model",
          "Any Title",
        ),
      ).toBe(true);
    });

    it("should return false when capabilities.nextEdit is false", () => {
      expect(
        modelSupportsNextEdit(
          { nextEdit: false },
          "mercury-coder",
          "Mercury Coder",
        ),
      ).toBe(false);
    });

    it("should prioritize capabilities over model name matching", () => {
      // Even though model name matches, capabilities should take precedence.
      expect(
        modelSupportsNextEdit(
          { nextEdit: false },
          "mercury-coder",
          "Mercury Coder",
        ),
      ).toBe(false);
    });
  });

  describe("when capabilities.nextEdit is undefined", () => {
    it("should return true for mercury-coder model (case insensitive)", () => {
      expect(modelSupportsNextEdit(undefined, "Mercury-Coder", undefined)).toBe(
        true,
      );
    });

    it("should return true for instinct", () => {
      expect(modelSupportsNextEdit(undefined, "instinct", undefined)).toBe(
        true,
      );
    });

    it("should return true when model contains supported model name as substring", () => {
      expect(
        modelSupportsNextEdit(
          undefined,
          "provider/mercury-coder-v2",
          undefined,
        ),
      ).toBe(true);
    });

    it("should return true when title contains supported model name", () => {
      expect(
        modelSupportsNextEdit(
          undefined,
          "some-model",
          "This is mercury-coder model",
        ),
      ).toBe(true);
    });

    it("should return true when title contains instinct", () => {
      expect(
        modelSupportsNextEdit(undefined, "some-model", "instinct deployment"),
      ).toBe(true);
    });

    it("should return true for unsupported models that have capabilities explicitly set to true", () => {
      expect(
        modelSupportsNextEdit(
          {
            nextEdit: true,
          },
          "gpt-4",
          "GPT-4 Model",
        ),
      ).toBe(true);
    });

    it("should return false for unsupported models", () => {
      expect(modelSupportsNextEdit(undefined, "gpt-4", "GPT-4 Model")).toBe(
        false,
      );
    });

    it("should return false when model and title are both undefined/null", () => {
      expect(modelSupportsNextEdit(undefined, "", undefined)).toBe(false);
    });

    it("should return false when model and title do not contain supported names", () => {
      expect(
        modelSupportsNextEdit(undefined, "claude-3", "Claude 3 Sonnet"),
      ).toBe(false);
    });
  });

  describe("edge cases", () => {
    it("should handle empty strings", () => {
      expect(modelSupportsNextEdit(undefined, "", "")).toBe(false);
    });

    it("should handle undefined title gracefully", () => {
      expect(modelSupportsNextEdit(undefined, "mercury-coder", undefined)).toBe(
        true,
      );
    });

    it("should handle case sensitivity correctly", () => {
      expect(
        modelSupportsNextEdit(undefined, "MERCURY-CODER", "instinct"),
      ).toBe(true);
    });

    it("should handle capabilities with other properties", () => {
      expect(
        modelSupportsNextEdit(
          {
            nextEdit: true,
            uploadImage: false,
          },
          "unsupported-model",
          undefined,
        ),
      ).toBe(true);
    });
  });
});
