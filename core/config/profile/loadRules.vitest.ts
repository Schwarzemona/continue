// File name: loadRules.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { RuleWithSource } from "../..";
import { walkDirCache } from "../../indexing/walkDir";
import { testIde } from "../../test/fixtures";
import {
  addToTestDir,
  setUpTestDir,
  tearDownTestDir,
} from "../../test/testDir";
import { CodebaseRulesCache } from "../markdown/loadCodebaseRules";
import { loadRules, uniqueRulesBySourceFile } from "./doLoadConfig";

describe("uniqueRulesBySourceFile", () => {
  it("keeps the first rule for each source file", () => {
    const rules: RuleWithSource[] = [
      {
        name: "colocated",
        source: "colocated-markdown",
        rule: "colocated body",
        sourceFile: "/same/path.md",
      },
      {
        name: "rules dir",
        source: "rules-block",
        rule: "rules dir body",
        sourceFile: "/same/path.md",
      },
    ];

    const result = uniqueRulesBySourceFile(rules);

    expect(result).toHaveLength(1);
    expect(result[0].source).toBe("colocated-markdown");
  });

  it("keeps rules without a source file", () => {
    const rules: RuleWithSource[] = [
      { name: "no file 1", source: "default-chat", rule: "body 1" },
      { name: "no file 2", source: "default-chat", rule: "body 2" },
    ];

    expect(uniqueRulesBySourceFile(rules)).toHaveLength(2);
  });
});

describe("loadRules", () => {
  beforeEach(async () => {
    setUpTestDir();
    walkDirCache.invalidate();

    addToTestDir([
      [".continuerules", "dot file rule body"],
      [
        ".continue/rules/dir-rule.md",
        "---\nname: dir rule\ndescription: from rules dir\nalwaysApply: false\n---\nbody",
      ],
      [
        "src/rules.md",
        "---\nname: colocated rule\ndescription: colocated\nalwaysApply: false\n---\nbody",
      ],
    ]);

    await CodebaseRulesCache.getInstance().refresh(testIde);
  });

  afterEach(() => {
    const cache = CodebaseRulesCache.getInstance();
    cache.rules = [];
    cache.errors = [];
    tearDownTestDir();
    walkDirCache.invalidate();
  });

  it("loads rules from all three registration paths", async () => {
    const { rules, errors } = await loadRules(testIde);

    expect(errors).toHaveLength(0);
    const sources = rules.map((rule) => rule.source);
    expect(sources).toContain(".continuerules");
    expect(sources).toContain("rules-block");
    expect(sources).toContain("colocated-markdown");
  });

  it("registers no source file twice", async () => {
    const { rules } = await loadRules(testIde);

    const sourceFiles = rules.filter(
      (rule) => rule.sourceFile !== undefined && rule.sourceFile !== "",
    );
    const unique = new Set(sourceFiles.map((rule) => rule.sourceFile));
    expect(unique.size).toBe(sourceFiles.length);
  });

  it("drops a cached rule that repeats a registered source file", async () => {
    const cache = CodebaseRulesCache.getInstance();
    const { rules: before } = await loadRules(testIde);
    const dirRule = before.find((rule) =>
      (rule.sourceFile ?? "").endsWith("dir-rule.md"),
    );
    expect(dirRule).toBeDefined();

    // 同じファイルが codebase 側でも登録された状況を模する
    cache.rules.push({ ...dirRule!, source: "colocated-markdown" });

    const { rules } = await loadRules(testIde);
    const duplicates = rules.filter((rule) =>
      (rule.sourceFile ?? "").endsWith("dir-rule.md"),
    );

    expect(duplicates).toHaveLength(1);
    expect(duplicates[0].source).toBe("colocated-markdown");
  });
});

describe("loadRules colocated rules timing", () => {
  beforeEach(() => {
    setUpTestDir();
    const cache = CodebaseRulesCache.getInstance();
    cache.rules = [];
    cache.errors = [];
    walkDirCache.invalidate();

    addToTestDir([
      [
        "src/rules.md",
        "---\nname: colocated rule\ndescription: colocated\nalwaysApply: false\n---\nbody",
      ],
    ]);
  });

  afterEach(() => {
    const cache = CodebaseRulesCache.getInstance();
    cache.rules = [];
    cache.errors = [];
    tearDownTestDir();
    walkDirCache.invalidate();
  });

  it("loadRules waits for an in-flight colocated rules refresh", async () => {
    const cache = CodebaseRulesCache.getInstance();

    // 起動直後の並び: refresh が終わらないうちに config load が始まる
    const refreshPromise = cache.refresh(testIde);
    expect(cache.rules).toHaveLength(0);

    const { rules } = await loadRules(testIde);

    // 空の一覧で tools 説明欄を確定させない（再 load でのズレを防ぐ）
    expect(rules.map((rule) => rule.name)).toContain("colocated rule");

    await refreshPromise;
  });

  it("loadRules returns colocated rules once the refresh completed", async () => {
    await CodebaseRulesCache.getInstance().refresh(testIde);

    const { rules } = await loadRules(testIde);

    expect(rules.map((rule) => rule.name)).toContain("colocated rule");
  });
});
