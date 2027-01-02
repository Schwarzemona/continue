// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { RuleObject } from "../schemas/index.js";

export enum RuleType {
  Always = "Always",
  AutoAttached = "Auto Attached",
  AgentRequested = "Agent Requested",
  Manual = "Manual",
}

export const RuleTypeDescriptions: Record<RuleType, string> = {
  [RuleType.Always]: "Always included in model context",
  [RuleType.AutoAttached]:
    "Included when files matching a glob pattern are referenced",
  [RuleType.AgentRequested]:
    "Available to AI, which decides whether to include it. Must provide a description",
  [RuleType.Manual]: "Only included when explicitly mentioned using @ruleName",
};

/**
 * Determines the rule type based on the rule properties
 */
export function getRuleType(rule: Partial<RuleObject>): RuleType {
  // Check if globs/regex have meaningful values (not empty arrays/strings)
  // frontmatter 由来の rule では globs / regex / description が型に反して
  // null 等になりうるため、型を確認してから判定する
  const hasGlobs =
    (typeof rule.globs === "string" || Array.isArray(rule.globs)) &&
    (Array.isArray(rule.globs)
      ? rule.globs.length > 0
      : rule.globs.trim().length > 0);
  const hasRegex =
    (typeof rule.regex === "string" || Array.isArray(rule.regex)) &&
    (Array.isArray(rule.regex)
      ? rule.regex.length > 0
      : rule.regex.trim().length > 0);

  // Auto Attached: has globs and/or regex patterns
  if (hasGlobs || hasRegex) {
    return RuleType.AutoAttached;
  }

  // Check if description has meaningful value
  const hasDescription =
    typeof rule.description === "string" && rule.description.trim().length > 0;

  // Agent Requested: has description and alwaysApply is false
  if (hasDescription && rule.alwaysApply === false) {
    return RuleType.AgentRequested;
  }

  // Manual: alwaysApply is false but no description
  if (rule.alwaysApply === false && !hasDescription) {
    return RuleType.Manual;
  }

  // Always: default case (alwaysApply true/undefined, no globs/regex)
  return RuleType.Always;
}
