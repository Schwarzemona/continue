// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { describe, expect, it, test } from "vitest";
import { createRuleFilePath } from "./utils";

describe("createRuleFilePath", () => {
  it("should create correct rule file path", () => {
    const result = createRuleFilePath("/workspace", "My Test Rule");
    expect(result).toBe("/workspace/.continue/rules/my-test-rule.md");
  });

  it("should handle special characters in rule name", () => {
    const result = createRuleFilePath("/home/user", "Rule with @#$% chars");
    expect(result).toBe("/home/user/.continue/rules/rule-with-chars.md");
  });

  it("should handle edge case rule names", () => {
    const result = createRuleFilePath("/test", "   Multiple   Spaces   ");
    expect(result).toBe("/test/.continue/rules/multiple-spaces.md");
  });
});

test("createRuleFilePath keeps non-ASCII rule names in the filename", () => {
  // 戻り値は URI のため日本語名は percent-encode されるが、
  // decode した実ファイル名が壊れていないことを検証する
  expect(decodeURIComponent(createRuleFilePath("/test", "テーマ管理"))).toBe(
    "/test/.continue/rules/テーマ管理.md",
  );
});

test("createRuleFilePath falls back to rule.md when no letter remains", () => {
  expect(createRuleFilePath("/test", "@#$")).toBe(
    "/test/.continue/rules/rule.md",
  );
});
