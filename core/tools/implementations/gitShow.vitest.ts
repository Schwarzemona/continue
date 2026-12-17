// File name: gitShow.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { expect, test } from "vitest";
import type { ILLM, ToolExtras } from "../..";
import { quoteGitArg } from "./git";
import { gitShowImpl } from "./gitShow";
import { REPO_PATH, REPO_URI } from "./gitTestMocks";

// LlamaAsyncEncoder の worker pool を使わず js-tiktoken の結果を使う
process.env.IS_BINARY = "1";

const TOPLEVEL = "rev-parse --show-toplevel";

function makeExtras(content: string, chatModel: ILLM | null = null) {
  const commands: string[] = [];
  const extras = {
    ide: {
      getWorkspaceDirs: async () => [REPO_URI],
      fileExists: async () => true,
      readFile: async () => "",
      getCurrentFile: async () => undefined,
      subprocess: async (command: string) => {
        commands.push(command);
        return [command.includes(TOPLEVEL) ? REPO_PATH : content, ""];
      },
    },
    config: { selectedModelByRole: { chat: chatModel } },
  } as unknown as ToolExtras;

  return { extras, commands };
}

test("gitShowImpl returns the HEAD version of a tracked file", async () => {
  const { extras, commands } = makeExtras("export const a = 1;");

  const result = await gitShowImpl({ filepath: "src/a.ts" }, extras);

  expect(commands[1]).toContain("show HEAD:src/a.ts");
  expect(result[0].name).toBe("HEAD: src/a.ts");
  expect(result[0].content).toBe("export const a = 1;");
});

test("gitShowImpl accepts another rev", async () => {
  const { extras, commands } = makeExtras("old");

  await gitShowImpl({ filepath: "src/a.ts", ref: "HEAD~2" }, extras);

  expect(commands[1]).toContain(`show ${quoteGitArg("HEAD~2:src/a.ts")}`);
});

test("gitShowImpl converts the filepath into a repo-relative pathspec", async () => {
  const { extras, commands } = makeExtras("nested");

  await gitShowImpl({ filepath: "docs/plan.md" }, extras);

  expect(commands[1]).toContain("plan.md");
  expect(commands[1]).not.toContain(REPO_PATH);
});

test("gitShowImpl maps a missing blob to an actionable error", async () => {
  const extras = {
    ide: {
      getWorkspaceDirs: async () => [REPO_URI],
      fileExists: async () => true,
      readFile: async () => "",
      getCurrentFile: async () => undefined,
      subprocess: async (command: string) => {
        if (command.includes(TOPLEVEL)) {
          return [REPO_PATH, ""];
        }
        throw new Error("fatal: path 'outside.ts' does not exist in 'HEAD'");
      },
    },
    config: { selectedModelByRole: { chat: null } },
  } as unknown as ToolExtras;

  await expect(gitShowImpl({ filepath: "outside.ts" }, extras)).rejects.toThrow(
    "指定されたパスまたはrefがリポジトリに存在しません",
  );
});

test("gitShowImpl throws when the content exceeds the read budget", async () => {
  const tinyModel = { contextLength: 10, title: "gpt-4o" } as unknown as ILLM;
  const { extras } = makeExtras("x".repeat(2000), tinyModel);

  await expect(gitShowImpl({ filepath: "src/a.ts" }, extras)).rejects.toThrow(
    /より大きいです/,
  );
});
