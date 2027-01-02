// File name: reasoningEfforts.ts
// © 2026 Schwarzemona All rights reserved.
import type {
  LLMFullCompletionOptions,
  ModelDescription,
  ReasoningEffort,
} from "../index.js";

/**
 * Provider ごとに受理される推論強度の一覧。
 * モデル名での分岐は行わず、非対応の組合せは API のエラーに委ねる。
 */
const EFFORTS_BY_PROVIDER: Record<string, ReasoningEffort[]> = {
  openai: ["minimal", "low", "medium", "high", "xhigh", "max"],
  anthropic: ["low", "medium", "high", "xhigh", "max"],
  gemini: ["minimal", "low", "medium", "high", "xhigh"],
  "llama.cpp": ["minimal", "low", "medium", "high", "xhigh", "max"],
};

export function getSupportedReasoningEfforts(
  model: ModelDescription | null | undefined,
): ReasoningEffort[] {
  if (!model) {
    return [];
  }
  return EFFORTS_BY_PROVIDER[model.underlyingProviderName] ?? [];
}

/**
 * 推論が有効な時に送信すべき強度。未設定であれば従来通りの "medium" を使う。
 */
export function resolveReasoningEffort(
  options: LLMFullCompletionOptions,
): ReasoningEffort | undefined {
  if (options.reasoning !== true) {
    return undefined;
  }
  return options.reasoningEffort ?? "medium";
}
