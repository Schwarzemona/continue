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

describe("loadMarkdownRules agent files", () => {
  beforeEach(() => {
    setUpTestDir();
    walkDirCache.invalidate();
  });

  afterEach(() => {
    tearDownTestDir();
    walkDirCache.invalidate();
  });

  function agentRules(rules: { source: string; sourceFile?: string }[]) {
    return rules.filter((rule) => rule.source === "agentFile");
  }

  it("falls back to CLAUDE.md when AGENTS.md and AGENT.md are absent", async () => {
    addToTestDir([
      ["CLAUDE.md", "---\nname: claude\ndescription: claude agent\n---\nbody"],
    ]);

    const { rules, errors } = await loadMarkdownRules(testIde);

    expect(errors).toHaveLength(0);
    const found = agentRules(rules);
    expect(found).toHaveLength(1);
    expect((found[0].sourceFile ?? "").endsWith("CLAUDE.md")).toBe(true);
  });

  it("falls back to AGENT.md when only it exists", async () => {
    addToTestDir([
      ["AGENT.md", "---\nname: agent\ndescription: agent md\n---\nbody"],
    ]);

    const { rules, errors } = await loadMarkdownRules(testIde);

    expect(errors).toHaveLength(0);
    const found = agentRules(rules);
    expect(found).toHaveLength(1);
    expect((found[0].sourceFile ?? "").endsWith("AGENT.md")).toBe(true);
  });

  it("uses only AGENTS.md when every agent file exists", async () => {
    addToTestDir([
      ["AGENTS.md", "agents body"],
      ["AGENT.md", "agent body"],
      ["CLAUDE.md", "claude body"],
    ]);

    const { rules } = await loadMarkdownRules(testIde);

    const found = agentRules(rules);
    expect(found).toHaveLength(1);
    expect((found[0].sourceFile ?? "").endsWith("AGENTS.md")).toBe(true);
  });
});
