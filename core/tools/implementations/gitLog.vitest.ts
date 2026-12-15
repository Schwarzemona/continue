// File name: gitLog.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { expect, test } from "vitest";
import { quoteGitArg } from "./git";
import { DEFAULT_GIT_LOG_LIMIT, getGitLogLimit, gitLogImpl } from "./gitLog";
import { gitCommands, makeGitExtras } from "./gitTestMocks";

test("getGitLogLimit defaults to 20 and clamps out-of-range values", () => {
  expect(getGitLogLimit({})).toBe(DEFAULT_GIT_LOG_LIMIT);
  expect(getGitLogLimit({ limit: 5 })).toBe(5);
  expect(getGitLogLimit({ limit: 0 })).toBe(1);
  expect(getGitLogLimit({ limit: 5000 })).toBe(200);
});

test("gitLogImpl logs from HEAD with a bounded count", async () => {
  const { extras, calls } = makeGitExtras(() => [
    "abc1234 2026-11-30 You feat: x",
    "",
  ]);

  const result = await gitLogImpl({ limit: 3 }, extras);

  const command = gitCommands(calls)[0];
  expect(command).toContain("log -n 3 ");
  expect(command).toContain(quoteGitArg("--pretty=format:%h %ad %an %s"));
  expect(command).toContain("--date=short HEAD");
  expect(result[0].content).toBe("abc1234 2026-11-30 You feat: x");
});

test("gitLogImpl restricts history to a filepath", async () => {
  const { extras, calls } = makeGitExtras();

  await gitLogImpl({ ref: "HEAD~5", filepath: "docs/変更.md" }, extras);

  const command = gitCommands(calls)[0];
  expect(command).toContain("log");
  expect(command).toContain("HEAD~5");
  expect(command).toContain(`-- ${quoteGitArg("docs/変更.md")}`);
});

test("gitLogImpl rejects an unsafe ref", async () => {
  const { extras, calls } = makeGitExtras();

  await expect(gitLogImpl({ ref: "HEAD; rm -rf /" }, extras)).rejects.toThrow(
    "不正なref指定です",
  );
  expect(calls).toHaveLength(0);
});

test("gitLogImpl reports when no commits are found", async () => {
  const { extras } = makeGitExtras(() => ["", ""]);
  const result = await gitLogImpl({}, extras);
  expect(result[0].content).toBe("コミットが見つかりません");
});
