// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { CostBreakdown } from "core/llm/util/calculateRequestCost";
import { calculateRequestCost } from "core/llm/util/calculateRequestCost";
import { useMemo } from "react";
import type { LLMInteraction, LLMResult } from "./useLLMLog";

/**
 * Hook returning memoized information about single logged prompt/response
 * query to the LLM.
 */
export default function useLLMSummary(interaction: LLMInteraction) {
  return useMemo(() => {
    if (interaction.start == null) {
      return {
        result: "",
        type: "",
      };
    }

    const type = interaction.start.kind.slice(5);

    let result;
    switch (interaction.end?.kind) {
      case "cancel":
        result = "Cancelled";
        break;
      case "error":
        result = "Error";
        break;
      case "success":
        result = "Success";
        break;
      case undefined:
        result = "";
    }

    let totalTime,
      toFirstToken,
      tokensPerSecond,
      promptTokens,
      generatedTokens,
      thinkingTokens;
    if (interaction.results.length > 0) {
      const firstGroup = interaction.results[0];
      const firstItem = firstGroup[0] as
        (typeof firstGroup)[number] | undefined;
      toFirstToken = firstItem
        ? firstItem.timestamp - interaction.start.timestamp
        : undefined;
    }
    if (interaction.end != null) {
      totalTime = interaction.end.timestamp - interaction.start.timestamp;
      promptTokens = interaction.end.promptTokens;
      generatedTokens = interaction.end.generatedTokens;
      thinkingTokens = interaction.end.thinkingTokens;
      if (toFirstToken != null) {
        tokensPerSecond =
          (generatedTokens + thinkingTokens) /
          ((totalTime - toFirstToken) / 1000);
      }
    } else {
      const lastGroup = interaction.results[interaction.results.length - 1] as
        LLMResult[] | undefined;
      const lastItem = lastGroup?.[lastGroup.length - 1];
      totalTime = lastItem
        ? lastItem.timestamp - interaction.start.timestamp
        : undefined;
    }

    let costBreakdown: CostBreakdown | null = null;
    if (
      interaction.end?.usage &&
      interaction.start.provider !== "" &&
      interaction.start.options.model !== ""
    ) {
      costBreakdown = calculateRequestCost(
        interaction.start.provider,
        interaction.start.options.model,
        interaction.end.usage,
      );
    }

    return {
      result,
      type,
      totalTime,
      toFirstToken,
      tokensPerSecond,
      promptTokens,
      generatedTokens,
      thinkingTokens,
      costBreakdown,
    };
  }, [interaction]);
}
