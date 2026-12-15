// File name: gitStatus.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import path from "node:path";
import { expect, test } from "vitest";
import { gitStatusImpl } from "./gitStatus";
import { gitCommands, makeGitExtras, REPO_PATH } from "./gitTestMocks";

test("gitStatusImpl runs porcelain status in the workspace repo dir", async () => {
  const { extras, calls } = makeGitExtras(() => [
    "## main...origin/main [ahead 1]\n M src/a.ts",
    "",
  ]);

  const result = await gitStatusImpl({}, extras);

  expect(gitCommands(calls)[0]).toContain("status --porcelain=v1 -uall -b");
  expect(calls[0].cwd).toBe(REPO_PATH);
  expect(result[0].content).toBe(
    "## main...origin/main [ahead 1]\n M src/a.ts",
  );
});

test("gitStatusImpl states that there are no changes", async () => {
  const { extras } = makeGitExtras(() => ["", ""]);
  const result = await gitStatusImpl({}, extras);
  expect(result[0].content).toBe("変更はありません");
});

test("gitStatusImpl uses the path argument as the git working dir", async () => {
  const subDir = path.join(REPO_PATH, "packages", "core");
  const { extras, calls } = makeGitExtras();

  await gitStatusImpl({ path: subDir }, extras);

  expect(calls[0].cwd).toBe(subDir);
});

test("gitStatusImpl surfaces a hint when the dir is not a git repo", async () => {
  const { extras } = makeGitExtras(() => {
    throw new Error(
      "fatal: not a git repository (or any of the parent directories): .git",
    );
  });

  await expect(gitStatusImpl({}, extras)).rejects.toThrow(
    "path にリポジトリ内のディレクトリを指定してください",
  );
});
