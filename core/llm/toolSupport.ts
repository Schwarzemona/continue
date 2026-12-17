// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ModelDescription } from "..";

export const PROVIDER_TOOL_SUPPORT: Record<string, (model: string) => boolean> =
  {
    anthropic: () => {
      return true;
    },
    openai: () => {
      return true;
    },
    gemini: () => {
      return true;
    },
    "llama.cpp": () => {
      return true;
    },
  };

export function isRecommendedAgentModel(_modelName: string): boolean {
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
