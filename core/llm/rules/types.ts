// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
export type RulePolicy = "on" | "off";
export interface RulePolicies {
  [ruleName: string]: RulePolicy;
}
