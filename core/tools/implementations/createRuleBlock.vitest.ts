// File name: createRuleBlock.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { parseMarkdownRule } from "@continuedev/config-yaml";
import { vi } from "vitest";
import { createRuleBlockImpl } from "./createRuleBlock";

const mockIde = {
  getWorkspaceDirs: vi.fn<() => Promise<string[]>>().mockResolvedValue(["/"]),
  writeFile: vi
    .fn<(path: string, content: string) => Promise<void>>()
    .mockResolvedValue(undefined),
  openFile: vi
    .fn<(path: string) => Promise<void>>()
    .mockResolvedValue(undefined),
};

const mockExtras = {
  ide: mockIde,
};

beforeEach(() => {
  vi.clearAllMocks();
});

test("createRuleBlockImpl should create a rule with glob pattern", async () => {
  const args = {
    name: "TypeScript Rule",
    rule: "Use interfaces for object shapes",
    description: "Always use interfaces",
    alwaysApply: true,
    globs: "**/*.{ts,tsx}",
  };

  await createRuleBlockImpl(args, mockExtras as any);

  const fileContent = mockIde.writeFile.mock.calls[0][1];

  const { frontmatter, markdown } = parseMarkdownRule(fileContent);

  expect(frontmatter).toEqual({
    name: "TypeScript Rule",
    alwaysApply: true,
    description: "Always use interfaces",
    globs: "**/*.{ts,tsx}",
  });

  expect(markdown).toContain("Use interfaces for object shapes");
});

test("createRuleBlockImpl should create a filename based on sanitized rule name using shared path function", async () => {
  const args = {
    name: "Special Ch@racters & Spaces",
    rule: "Handle special characters",
    description: "Test rule",
    alwaysApply: false,
  };

  await createRuleBlockImpl(args, mockExtras as any);

  const fileUri = mockIde.writeFile.mock.calls[0][0];
  expect(fileUri).toBe("/.continue/rules/special-chracters-spaces.md");
});

test("createRuleBlockImpl should create a rule with description pattern", async () => {
  const args = {
    name: "Description Test",
    rule: "This is the rule content",
    description: "This is a detailed explanation of the rule",
    alwaysApply: true,
  };

  await createRuleBlockImpl(args, mockExtras as any);

  const fileContent = mockIde.writeFile.mock.calls[0][1];

  const { frontmatter, markdown } = parseMarkdownRule(fileContent);

  expect(frontmatter).toEqual({
    name: "Description Test",
    alwaysApply: true,
    description: "This is a detailed explanation of the rule",
  });

  expect(markdown).toContain("This is the rule content");
});

test("createRuleBlockImpl should include both globs and description in frontmatter", async () => {
  const args = {
    name: "Complete Rule",
    rule: "Follow this standard",
    description: "This rule enforces our team standards",
    alwaysApply: false,
    globs: "**/*.js",
  };

  await createRuleBlockImpl(args, mockExtras as any);

  const fileContent = mockIde.writeFile.mock.calls[0][1];

  const { frontmatter, markdown } = parseMarkdownRule(fileContent);

  expect(frontmatter).toEqual({
    name: "Complete Rule",
    alwaysApply: false,
    description: "This rule enforces our team standards",
    globs: "**/*.js",
  });

  expect(markdown).toContain("Follow this standard");
});

test("createRuleBlockImpl should create a rule with alwaysApply set to false", async () => {
  const args = {
    name: "Conditional Rule",
    rule: "This rule should not always be applied",
    description: "Optional rule",
    alwaysApply: false,
  };

  await createRuleBlockImpl(args, mockExtras as any);

  const fileContent = mockIde.writeFile.mock.calls[0][1];

  const { frontmatter } = parseMarkdownRule(fileContent);

  expect(frontmatter).toEqual({
    name: "Conditional Rule",
    alwaysApply: false,
    description: "Optional rule",
  });
});

test("createRuleBlockImpl should write globs as a list when an array is passed", async () => {
  const args = {
    name: "Array Glob Rule",
    rule: "Use rem units in GUI styles",
    description: "Apply to GUI style files",
    alwaysApply: false,
    globs: ["**/gui/**/*.tsx", "**/gui/**/*.css"],
  };

  await createRuleBlockImpl(args, mockExtras as any);

  const fileContent = mockIde.writeFile.mock.calls[0][1];
  const { frontmatter } = parseMarkdownRule(fileContent);

  // 文字列化された "['a','b']" が単一 glob として保存される不具合の回帰防止
  expect(frontmatter.globs).toEqual(["**/gui/**/*.tsx", "**/gui/**/*.css"]);
});

test("createRuleBlockImpl should restore a JSON array passed as a string for globs", async () => {
  const args = {
    name: "JSON String Glob Rule",
    rule: "Follow the redux conventions",
    description: "Apply to redux files",
    alwaysApply: false,
    globs: '["src/**/*.ts", "tests/**/*.ts"]',
  };

  await createRuleBlockImpl(args, mockExtras as any);

  const fileContent = mockIde.writeFile.mock.calls[0][1];
  const { frontmatter } = parseMarkdownRule(fileContent);

  expect(frontmatter.globs).toEqual(["src/**/*.ts", "tests/**/*.ts"]);
});

test("createRuleBlockImpl should keep a glob containing a character class as a single string", async () => {
  const args = {
    name: "Character Class Glob Rule",
    rule: "Lint these files strictly",
    description: "Apply to files under a or b",
    alwaysApply: false,
    globs: "[abc]/*.ts",
  };

  await createRuleBlockImpl(args, mockExtras as any);

  const fileContent = mockIde.writeFile.mock.calls[0][1];
  const { frontmatter } = parseMarkdownRule(fileContent);

  expect(frontmatter.globs).toBe("[abc]/*.ts");
});

test("createRuleBlockImpl should write regex as a list when an array is passed", async () => {
  const args = {
    name: "Array Regex Rule",
    rule: "Review React hooks carefully",
    description: "Apply to hook files",
    alwaysApply: false,
    regex: ["useEffect", "\\bclass\\b"],
  };

  await createRuleBlockImpl(args, mockExtras as any);

  const fileContent = mockIde.writeFile.mock.calls[0][1];
  const { frontmatter } = parseMarkdownRule(fileContent);

  expect(frontmatter.regex).toEqual(["useEffect", "\\bclass\\b"]);
});

test("createRuleBlockImpl should omit globs when an empty array is passed", async () => {
  const args = {
    name: "Empty Glob Rule",
    rule: "No glob restriction",
    description: "Apply anywhere",
    alwaysApply: false,
    globs: [],
  };

  await createRuleBlockImpl(args, mockExtras as any);

  const fileContent = mockIde.writeFile.mock.calls[0][1];
  const { frontmatter } = parseMarkdownRule(fileContent);

  expect(frontmatter.globs).toBeUndefined();
});

test("createRuleBlockImpl should reject a non-string element in globs", async () => {
  const args = {
    name: "Invalid Glob Element Rule",
    rule: "This rule has a malformed glob",
    description: "Should fail",
    alwaysApply: false,
    globs: ["src/**/*.ts", 3],
  };

  await expect(createRuleBlockImpl(args, mockExtras as any)).rejects.toThrow(
    "文字列でなければなりません",
  );
});
