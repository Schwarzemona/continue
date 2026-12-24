// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { markdownToRule } from "@continuedev/config-yaml";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { IDE } from "../..";
import { walkDirs } from "../../indexing/walkDir";
import { CodebaseRulesCache, loadCodebaseRules } from "./loadCodebaseRules";

// Mock dependencies
vi.mock("../../indexing/walkDir", () => ({
  walkDirs: vi.fn(),
}));

vi.mock("@continuedev/config-yaml", () => ({
  markdownToRule: vi.fn(),
}));

describe("loadCodebaseRules", () => {
  // Mock IDE with properly typed mock functions
  const mockIde = {
    fileExists: vi.fn().mockImplementation(() => true),
    readFile: vi.fn() as unknown as IDE["readFile"] & {
      mockImplementation: (...args: any[]) => any;
    },
    getWorkspaceDirs: vi.fn() as unknown as IDE["getWorkspaceDirs"] & {
      mockImplementation: (...args: any[]) => any;
    },
  } as unknown as IDE;

  // Mock rule content
  const mockRuleContent: Record<string, string> = {
    "file:///workspace/src/rules.md":
      "# General Rules\nFollow coding standards",
    "file:///workspace/src/redux/rules.md":
      '---\nglobs: "**/*.{ts,tsx}"\n---\n# Redux Rules\nUse Redux Toolkit',
    "file:///workspace/src/components/rules.md":
      '---\nglobs: ["**/*.tsx", "**/*.jsx"]\n---\n# Component Rules\nUse functional components',
    "file:///workspace/.continue/rules.md":
      "# Global Rules\nFollow project guidelines",
  };

  // Mock converted rules
  const mockConvertedRules: Record<string, any> = {
    "file:///workspace/src/rules.md": {
      name: "General Rules",
      rule: "Follow coding standards",
      source: "colocated-markdown",
      sourceFile: "file:///workspace/src/rules.md",
    },
    "file:///workspace/src/redux/rules.md": {
      name: "Redux Rules",
      rule: "Use Redux Toolkit",
      globs: "**/*.{ts,tsx}",
      source: "colocated-markdown",
      sourceFile: "file:///workspace/src/redux/rules.md",
    },
    "file:///workspace/src/components/rules.md": {
      name: "Component Rules",
      rule: "Use functional components",
      globs: ["**/*.tsx", "**/*.jsx"],
      source: "colocated-markdown",
      sourceFile: "file:///workspace/src/components/rules.md",
    },
    "file:///workspace/.continue/rules.md": {
      name: "Global Rules",
      rule: "Follow project guidelines",
      source: "colocated-markdown",
      sourceFile: "file:///workspace/.continue/rules.md",
    },
  };

  beforeEach(() => {
    // Setup mocks
    vi.resetAllMocks();

    // Mock walkDirs to return our test files
    (walkDirs as any).mockResolvedValue([
      ...Object.keys(mockRuleContent),
      "file:///workspace/src/utils/helper.ts", // Non-rules file
    ]);

    // Mock getWorkspaceDirs to return a workspace directory
    (mockIde.getWorkspaceDirs as any).mockResolvedValue(["file:///workspace"]);

    // Mock readFile to return content based on path
    (mockIde.readFile as any).mockImplementation((path: string) => {
      return Promise.resolve(mockRuleContent[path] || "");
    });

    // Mock markdownToRule to return converted rules
    (markdownToRule as any).mockImplementation(
      (content: string, options: any) => {
        return mockConvertedRules[options.fileUri];
      },
    );
  });

  afterEach(() => {
    vi.resetAllMocks();
  });
  it("should load rules from all rules.md files in the workspace", async () => {
    const { rules, errors } = await loadCodebaseRules(mockIde);

    // Should find all rules.md files
    expect(walkDirs).toHaveBeenCalledWith(mockIde);

    // Should read all rules.md files
    expect(mockIde.readFile).toHaveBeenCalledTimes(4);
    expect(mockIde.readFile).toHaveBeenCalledWith(
      "file:///workspace/src/rules.md",
    );
    expect(mockIde.readFile).toHaveBeenCalledWith(
      "file:///workspace/src/redux/rules.md",
    );
    expect(mockIde.readFile).toHaveBeenCalledWith(
      "file:///workspace/src/components/rules.md",
    );
    expect(mockIde.readFile).toHaveBeenCalledWith(
      "file:///workspace/.continue/rules.md",
    );

    // Should convert all rules
    expect(markdownToRule).toHaveBeenCalledTimes(4);

    // Should return all rules
    expect(rules).toHaveLength(4);
    expect(rules).toContainEqual(
      mockConvertedRules["file:///workspace/src/rules.md"],
    );
    expect(rules).toContainEqual(
      mockConvertedRules["file:///workspace/src/redux/rules.md"],
    );
    expect(rules).toContainEqual(
      mockConvertedRules["file:///workspace/src/components/rules.md"],
    );
    expect(rules).toContainEqual(
      mockConvertedRules["file:///workspace/.continue/rules.md"],
    );

    // Should not have errors
    expect(errors).toHaveLength(0);
  });

  it("should handle errors when reading a rule file", async () => {
    // Setup mock to throw for a specific file
    (mockIde.readFile as any).mockImplementation((path: string) => {
      if (path === "file:///workspace/src/redux/rules.md") {
        return Promise.reject(new Error("Failed to read file"));
      }
      return Promise.resolve(mockRuleContent[path] || "");
    });

    const { rules, errors } = await loadCodebaseRules(mockIde);

    // Should still return other rules
    expect(rules).toHaveLength(3);
    expect(rules).toContainEqual(
      mockConvertedRules["file:///workspace/src/rules.md"],
    );
    expect(rules).toContainEqual(
      mockConvertedRules["file:///workspace/src/components/rules.md"],
    );
    expect(rules).toContainEqual(
      mockConvertedRules["file:///workspace/.continue/rules.md"],
    );

    // Should have one error
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toContain(
      "Failed to parse colocated rule file file:///workspace/src/redux/rules.md: Failed to read file",
    );
  });

  it("should handle errors when walkDirs fails", async () => {
    // Setup mock to throw
    (walkDirs as any).mockRejectedValue(
      new Error("Failed to walk directories"),
    );
    const { rules, errors } = await loadCodebaseRules(mockIde);

    // Should return no rules
    expect(rules).toHaveLength(0);

    // Should have one error
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toContain("Error loading colocated rule files");
  });
});

describe("CodebaseRulesCache", () => {
  const mockIde = {
    readFile: vi.fn() as unknown as IDE["readFile"],
    getWorkspaceDirs: vi
      .fn()
      .mockResolvedValue([
        "file:///workspace",
      ]) as unknown as IDE["getWorkspaceDirs"],
  } as unknown as IDE;

  beforeEach(() => {
    vi.resetAllMocks();
    (walkDirs as any).mockResolvedValue(["file:///workspace/src/rules.md"]);
    (mockIde.getWorkspaceDirs as any).mockResolvedValue(["file:///workspace"]);
    (mockIde.readFile as any).mockResolvedValue("# Rule\nbody");
    (markdownToRule as any).mockImplementation(() => ({
      name: "General Rules",
      rule: "Follow coding standards",
      sourceFile: "file:///workspace/src/rules.md",
    }));

    const cache = CodebaseRulesCache.getInstance();
    cache.rules = [];
    cache.errors = [];
  });

  afterEach(() => {
    const cache = CodebaseRulesCache.getInstance();
    cache.rules = [];
    cache.errors = [];
    vi.resetAllMocks();
  });

  it("waitForPendingRefresh waits for an in-flight refresh", async () => {
    const cache = CodebaseRulesCache.getInstance();

    const refreshPromise = cache.refresh(mockIde);
    // refresh 中はまだ空の一覧
    expect(cache.rules).toHaveLength(0);

    await cache.waitForPendingRefresh();
    expect(cache.rules).toHaveLength(1);

    await refreshPromise;
    // 完了後の待機は即解決し、結果は変わらない
    await cache.waitForPendingRefresh();
    expect(cache.rules).toHaveLength(1);
  });

  it("waitForPendingRefresh resolves immediately when no refresh is running", async () => {
    const cache = CodebaseRulesCache.getInstance();
    await cache.refresh(mockIde);

    await cache.waitForPendingRefresh();

    expect(cache.rules).toHaveLength(1);
  });
});
