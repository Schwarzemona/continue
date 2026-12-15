// File name: gitDiff.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { expect, test } from "vitest";
import { quoteGitArg } from "./git";
import { gitDiffImpl } from "./gitDiff";
import { gitCommands, makeGitExtras } from "./gitTestMocks";

test("gitDiffImpl diffs against HEAD by default", async () => {
  const { extras, calls } = makeGitExtras(() => [
    "diff --git a/a.ts b/a.ts",
    "",
  ]);

  const result = await gitDiffImpl({}, extras);

  expect(gitCommands(calls)[0]).toContain("diff HEAD");
  expect(result[0].description).toContain("HEAD との差分");
});

test("gitDiffImpl restricts the diff to one filepath", async () => {
  const { extras, calls } = makeGitExtras();

  await gitDiffImpl({ filepath: "src/a b.ts" }, extras);

  expect(gitCommands(calls)[0]).toContain(`-- ${quoteGitArg("src/a b.ts")}`);
});

test("gitDiffImpl reads staged changes with --staged", async () => {
  const { extras, calls } = makeGitExtras();

  const result = await gitDiffImpl({ staged: true }, extras);

  expect(gitCommands(calls)[0]).toContain("diff --staged");
  expect(result[0].description).toContain("ステージ済み変更");
});

test("gitDiffImpl states that there is no difference", async () => {
  const { extras } = makeGitExtras(() => ["", ""]);
  const result = await gitDiffImpl({}, extras);
  expect(result[0].content).toBe("差分はありません");
});

test("gitDiffImpl rejects an unsafe ref", async () => {
  const { extras } = makeGitExtras();
  await expect(gitDiffImpl({ ref: "HEAD --hard" }, extras)).rejects.toThrow(
    "不正なref指定です",
  );
});
