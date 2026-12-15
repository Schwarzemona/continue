// File name: getPromptFiles.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import * as fs from "fs";
import * as path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { walkDirCache } from "../indexing/walkDir";
import { testIde } from "../test/fixtures";
import { addToTestDir, setUpTestDir, tearDownTestDir } from "../test/testDir";
import { getGlobalPromptsPath } from "../util/paths";
import { getAllPromptFiles } from "./getPromptFiles";

describe("getAllPromptFiles rules/prompts separation", () => {
  beforeEach(() => {
    setUpTestDir();
    walkDirCache.invalidate();

    addToTestDir([
      ".continue/prompts/",
      [".continue/prompts/prompt1.md", "prompt markdown"],
      [".continue/prompts/prompt2.prompt", "prompt v1"],
      ".continue/rules/",
      [".continue/rules/rule1.md", "rule markdown"],
    ]);
  });

  afterEach(() => {
    tearDownTestDir();
    walkDirCache.invalidate();
  });

  it("reads .md and .prompt from the workspace prompts dir but not from the rules dir", async () => {
    const files = await getAllPromptFiles(testIde);
    const basenames = files.map((f) => f.path.split(/[\\/]/).pop());

    expect(basenames).toContain("prompt1.md");
    expect(basenames).toContain("prompt2.prompt");
    expect(basenames).not.toContain("rule1.md");
  });

  it("reads global prompt files with .md extension from the global prompts dir", async () => {
    const globalPromptsDir = getGlobalPromptsPath();
    fs.mkdirSync(globalPromptsDir, { recursive: true });
    const globalMd = path.join(globalPromptsDir, "global-prompt.md");
    fs.writeFileSync(globalMd, "global prompt markdown");

    try {
      const files = await getAllPromptFiles(testIde);
      const basenames = files.map((f) => f.path.split(/[\\/]/).pop());
      expect(basenames).toContain("global-prompt.md");
    } finally {
      fs.rmSync(globalMd, { force: true });
    }
  });
});
