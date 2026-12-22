// File name: gitPush.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { expect, test } from "vitest";
import { gitPushImpl } from "./gitPush";
import { gitCommands, makeGitExtras } from "./gitTestMocks";

function makePushExtras(currentBranch = "feature/x") {
  return makeGitExtras((command) => {
    if (command.includes("rev-parse --abbrev-ref")) {
      return [currentBranch, ""];
    }
    return [
      "",
      "To https://example.com/repo.git\n   abc1234..def5678  feature/x -> feature/x",
    ];
  });
}

test("gitPushImpl pushes the current upstream configuration by default", async () => {
  const { extras, calls } = makePushExtras();

  const result = await gitPushImpl({}, extras);

  expect(gitCommands(calls)).toHaveLength(1);
  expect(gitCommands(calls)[0]).toContain("push");
  expect(gitCommands(calls)[0]).not.toContain("--force");
  expect(result[0].content).toContain("feature/x -> feature/x");
});

test("gitPushImpl sets the upstream using the current branch", async () => {
  const { extras, calls } = makePushExtras("feature/x");

  await gitPushImpl({ remote: "origin", setUpstream: true }, extras);

  expect(
    gitCommands(calls).some((command) =>
      command.includes("push --set-upstream origin feature/x"),
    ),
  ).toBe(true);
});

test("gitPushImpl supports a dry run", async () => {
  const { extras, calls } = makePushExtras();

  const result = await gitPushImpl({ dryRun: true, branch: "main" }, extras);

  expect(gitCommands(calls)[0]).toContain("push --dry-run main");
  expect(result[0].name).toBe("git push (dry-run)");
});

test("gitPushImpl reports a rejected push with a pull hint", async () => {
  const { extras } = makeGitExtras((_command) => {
    throw new Error(" ! [rejected] main -> main (non-fast-forward)");
  });

  await expect(gitPushImpl({}, extras)).rejects.toThrow(
    "リモートが進んでいます。先にgit_pullしてください",
  );
});

test("gitPushImpl refuses to guess a branch on a detached HEAD", async () => {
  const { extras } = makePushExtras("HEAD");

  await expect(gitPushImpl({ setUpstream: true }, extras)).rejects.toThrow(
    "デタッチドHEADです。branchを指定してください",
  );
});
