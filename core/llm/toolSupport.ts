// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { ModelDescription } from "..";

export const PROVIDER_TOOL_SUPPORT: Record<string, (model: string) => boolean> =
  {
    anthropic: (model) => {
      if (model.includes("claude-2") || model.includes("claude-instant")) {
        return false;
      }
      if (["claude"].some((part) => model.toLowerCase().startsWith(part))) {
        return true;
      }
      return false;
    },
    openai: (model) => {
      const lower = model.toLowerCase();
      // https://platform.openai.com/docs/guides/function-calling#models-supporting-function-calling
      if (
        lower.match(/^gpt-[4-9]/) ||
        lower.match(/^o[1-9]/) ||
        lower.startsWith("codex")
      ) {
        return true;
      }

      // LGAI EXAONE models expose an OpenAI-compatible API with tool
      // calling support when served via frameworks like vLLM
      if (lower.includes("exaone")) {
        return true;
      }

      if (lower.includes("gpt-oss")) {
        return true;
      }

      // https://ai.google.dev/gemma/docs/capabilities/function-calling
      if (lower.startsWith("gemma")) {
        return true;
      }

      // firworks-ai https://docs.fireworks.ai/guides/function-calling
      if (model.startsWith("accounts/fireworks/models/")) {
        switch (model.substring(26)) {
          case "llama-v3p1-405b-instruct":
          case "llama-v3p1-70b-instruct":
          case "qwen2p5-72b-instruct":
          case "firefunction-v1":
          case "firefunction-v2":
            return true;
          default:
            return false;
        }
      }

      return false;
    },
    gemini: (model) => {
      // All gemini models support function calling
      return model.toLowerCase().includes("gemini");
    },
  };

export function isRecommendedAgentModel(modelName: string): boolean {
  // AND behavior
  //const recs: RegExp[][] = [
  //  [/o[134]/],
  //  [/deepseek/, /r1|reasoner/],
  //  [/gemini/, /2\.5/, /pro/],
  //  [/gemini/, /3\.1-pro|3-flash-preview/],
  //  [/gemma/, /4/, /[2-9][0-9]/],
  //  [/gpt-[5-9]/],
  //  [/gpt-4\.1/],
  //  [/codex/],
  //  [/claude/, /sonnet/, /3\.7|3-7|(?<!\d)-[4-9]/],
  //  [/claude/, /opus/, /(?<!\d)-[4-9]/],
  //  [/grok-code/],
  //  [/grok-[4-9][\.-]\d/],
  //  [/claude/, /[4-9]-[5-9]/],
  //];
  //for (const combo of recs) {
  //  if (combo.every((regex) => modelName.toLowerCase().match(regex))) {
  //    return true;
  //  }
  //}
  return true;
}
export function modelSupportsNativeTools(modelDescription: ModelDescription) {
  if (modelDescription.capabilities?.tools !== undefined) {
    return modelDescription.capabilities.tools;
  }

  const providerSupport = PROVIDER_TOOL_SUPPORT[modelDescription.provider];
  if (!providerSupport) {
    return false;
  }
  return providerSupport(modelDescription.model) ?? false;
}
