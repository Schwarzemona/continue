// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
// File name: requestRule.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import type { RuleWithSource } from "../..";
import { getRequestRuleDescription } from "./requestRule";

describe("getRequestRuleDescription", () => {
  it("should return no rules message when no agent-requested rules exist", () => {
    const rules: RuleWithSource[] = [
      {
        name: "Always Apply Rule",
        description: "This rule always applies",
        source: "default-chat",
        rule: "Always use semicolons",
        alwaysApply: true,
        sourceFile: "/path/to/rule1.md",
      },
      {
        name: "Rule with Globs",
        description: "This rule has globs",
        source: "rules-block",
        rule: "Use TypeScript",
        globs: "**/*.ts",
        sourceFile: "/path/to/rule2.md",
      },
    ];

    const result = getRequestRuleDescription(rules);

    expect(result).toBe(
      "ルールの内容を返します。ルールが当てはまるタイミングには、そのルールを必ず取得します。利用可能なルール:\n" +
        "なし",
    );
  });

  it("should return formatted rules when agent-requested rules exist", () => {
    const rules: RuleWithSource[] = [
      {
        name: "Agent Rule 1",
        description: "First agent-requested rule",
        source: "rules-block",
        rule: "Use consistent formatting",
        alwaysApply: false,
        sourceFile: "/path/to/agent-rule1.md",
      },
      {
        name: "Agent Rule 2",
        description: "Second agent-requested rule",
        source: "default-agent",
        rule: "Follow naming conventions",
        alwaysApply: false,
        sourceFile: "/path/to/agent-rule2.md",
      },
      // These should be filtered out
      {
        name: "Always Apply Rule",
        description: "This rule always applies",
        source: "default-chat",
        rule: "Always use semicolons",
        alwaysApply: true,
        sourceFile: "/path/to/rule1.md",
      },
      {
        name: "Rule with Globs",
        description: "This rule has globs",
        source: "rules-block",
        rule: "Use TypeScript",
        globs: "**/*.ts",
        sourceFile: "/path/to/rule2.md",
      },
    ];

    const result = getRequestRuleDescription(rules);

    const expected =
      "ルールの内容を返します。ルールが当てはまるタイミングには、そのルールを必ず取得します。利用可能なルール:\n" +
      "Agent Rule 1: First agent-requested rule\n" +
      "Agent Rule 2: Second agent-requested rule";

    expect(result).toBe(expected);
  });

  it("should handle rules with missing description", () => {
    const rules: RuleWithSource[] = [
      {
        name: "Rule Without Description",
        source: "rules-block",
        rule: "Some rule content",
        alwaysApply: false,
        sourceFile: "/path/to/no-desc-rule.md",
      },
    ];

    const result = getRequestRuleDescription(rules);

    const expected =
      "ルールの内容を返します。ルールが当てはまるタイミングには、そのルールを必ず取得します。利用可能なルール:\n" +
      "Rule Without Description: undefined";

    expect(result).toBe(expected);
  });

  it("should handle rules with missing name", () => {
    const rules: RuleWithSource[] = [
      {
        description: "Rule without name",
        source: "rules-block",
        rule: "Some rule content",
        alwaysApply: false,
        sourceFile: "/path/to/no-name-rule.md",
      },
    ];

    const result = getRequestRuleDescription(rules);

    const expected =
      "ルールの内容を返します。ルールが当てはまるタイミングには、そのルールを必ず取得します。利用可能なルール:\n" +
      "undefined: Rule without name";

    expect(result).toBe(expected);
  });

  it("should handle rules with missing sourceFile", () => {
    const rules: RuleWithSource[] = [
      {
        name: "Rule Without File",
        description: "Rule without file path",
        source: "rules-block",
        rule: "Some rule content",
        alwaysApply: false,
      },
    ];

    const result = getRequestRuleDescription(rules);

    const expected =
      "ルールの内容を返します。ルールが当てはまるタイミングには、そのルールを必ず取得します。利用可能なルール:\n" +
      "Rule Without File: Rule without file path";

    expect(result).toBe(expected);
  });

  it("should filter out rules with alwaysApply undefined (truthy)", () => {
    const rules: RuleWithSource[] = [
      {
        name: "Rule with undefined alwaysApply",
        description: "This should be filtered out",
        source: "rules-block",
        rule: "Some rule",
        sourceFile: "/path/to/rule.md",
        // alwaysApply is undefined, which is truthy in the filter condition
      },
      {
        name: "Valid Agent Rule",
        description: "This should be included",
        source: "rules-block",
        rule: "Some rule",
        alwaysApply: false,
        sourceFile: "/path/to/valid-rule.md",
      },
    ];

    const result = getRequestRuleDescription(rules);

    const expected =
      "ルールの内容を返します。ルールが当てはまるタイミングには、そのルールを必ず取得します。利用可能なルール:\n" +
      "Valid Agent Rule: This should be included";

    expect(result).toBe(expected);
  });

  it("should filter out rules with any globs defined", () => {
    const rules: RuleWithSource[] = [
      {
        name: "Rule with string globs",
        description: "This should be filtered out",
        source: "rules-block",
        rule: "Some rule",
        alwaysApply: false,
        globs: "**/*.ts",
        sourceFile: "/path/to/rule1.md",
      },
      {
        name: "Rule with array globs",
        description: "This should also be filtered out",
        source: "rules-block",
        rule: "Some rule",
        alwaysApply: false,
        globs: ["**/*.ts", "**/*.js"],
        sourceFile: "/path/to/rule2.md",
      },
      {
        name: "Valid Agent Rule",
        description: "This should be included",
        source: "rules-block",
        rule: "Some rule",
        alwaysApply: false,
        sourceFile: "/path/to/valid-rule.md",
      },
    ];

    const result = getRequestRuleDescription(rules);

    const expected =
      "ルールの内容を返します。ルールが当てはまるタイミングには、そのルールを必ず取得します。利用可能なルール:\n" +
      "Valid Agent Rule: This should be included";

    expect(result).toBe(expected);
  });

  it("should handle empty rules array", () => {
    const rules: RuleWithSource[] = [];

    const result = getRequestRuleDescription(rules);

    expect(result).toBe(
      "ルールの内容を返します。ルールが当てはまるタイミングには、そのルールを必ず取得します。利用可能なルール:\n" +
        "なし",
    );
  });

  it("should handle single agent-requested rule", () => {
    const rules: RuleWithSource[] = [
      {
        name: "Single Rule",
        description: "The only agent-requested rule",
        source: "rules-block",
        rule: "Follow this guideline",
        alwaysApply: false,
        sourceFile: "/path/to/single-rule.md",
      },
    ];

    const result = getRequestRuleDescription(rules);

    const expected =
      "ルールの内容を返します。ルールが当てはまるタイミングには、そのルールを必ず取得します。利用可能なルール:\n" +
      "Single Rule: The only agent-requested rule";

    expect(result).toBe(expected);
  });

  it("should list a duplicated rule name only once", () => {
    const rules: RuleWithSource[] = [
      {
        name: "Dup Rule",
        description: "first registration",
        source: "rules-block",
        rule: "first body",
        alwaysApply: false,
        sourceFile: "/path/to/first.md",
      },
      {
        name: "Dup Rule",
        description: "second registration",
        source: "colocated-markdown",
        rule: "second body",
        alwaysApply: false,
        sourceFile: "/path/to/second.md",
      },
    ];

    const result = getRequestRuleDescription(rules);

    const expected =
      "ルールの内容を返します。ルールが当てはまるタイミングには、そのルールを必ず取得します。利用可能なルール:\n" +
      "Dup Rule: first registration";

    expect(result).toBe(expected);
  });

  it("should list agent-requested rules in ascending name order", () => {
    const rules: RuleWithSource[] = [
      {
        name: "zeta-rule",
        description: "last alphabetically",
        source: "rules-block",
        rule: "z body",
        alwaysApply: false,
        sourceFile: "/path/to/z.md",
      },
      {
        name: "Alpha rule",
        description: "first alphabetically",
        source: "colocated-markdown",
        rule: "a body",
        alwaysApply: false,
        sourceFile: "/path/to/a.md",
      },
      {
        name: "beta rule",
        description: "middle",
        source: "rules-block",
        rule: "b body",
        alwaysApply: false,
        sourceFile: "/path/to/b.md",
      },
    ];

    const result = getRequestRuleDescription(rules);

    const expected =
      "ルールの内容を返します。ルールが当てはまるタイミングには、そのルールを必ず取得します。利用可能なルール:\n" +
      "Alpha rule: first alphabetically\n" +
      "beta rule: middle\n" +
      "zeta-rule: last alphabetically";

    expect(result).toBe(expected);
  });
});
