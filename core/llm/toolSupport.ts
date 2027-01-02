// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ModelDescription } from "..";

// 未知の provider では添字アクセスが undefined になるため型を正直にする
export const PROVIDER_TOOL_SUPPORT: Record<
  string,
  ((model: string) => boolean) | undefined
> = {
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
  if (providerSupport === undefined) {
    return false;
  }
  return providerSupport(modelDescription.model);
}
