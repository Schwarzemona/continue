// File name: loadMarkdownRules.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { walkDirCache } from "../../indexing/walkDir";
import { testIde } from "../../test/fixtures";
import {
  addToTestDir,
  setUpTestDir,
  tearDownTestDir,
} from "../../test/testDir";
import { loadMarkdownRules } from "./loadMarkdownRules";

describe("loadMarkdownRules rules/prompts separation", () => {
  beforeEach(() => {
    setUpTestDir();
    walkDirCache.invalidate();

    addToTestDir([
      ".continue/rules/",
      [".continue/rules/plain-rule.md", "plain rule content"],
      [
        ".continue/rules/invokable-rule.md",
        "---\nname: invocable\ninvokable: true\n---\nbody",
      ],
      ".continue/prompts/",
      [
        ".continue/prompts/task-prompt.md",
        "---\nname: /task\ndescription: task prompt\n---\nprompt body",
      ],
    ]);
  });

  afterEach(() => {
    tearDownTestDir();
    walkDirCache.invalidate();
  });

  it("does not load markdown files from the prompts directory as rules", async () => {
    const { rules, errors } = await loadMarkdownRules(testIde);

    expect(errors).toHaveLength(0);
    const sourceFiles = rules.map((rule) => rule.sourceFile ?? "");
    expect(sourceFiles.some((f) => f.split(/[\\/]/).includes("prompts"))).toBe(
      false,
    );
  });

  it("loads non-invokable markdown rules from the rules directory", async () => {
    const { rules } = await loadMarkdownRules(testIde);

    const ruleFiles = rules
      .map((rule) => (rule.sourceFile ?? "").split(/[\\/]/).pop())
      .filter(Boolean);
    expect(ruleFiles).toContain("plain-rule.md");
    expect(ruleFiles).not.toContain("invokable-rule.md");
  });
});
