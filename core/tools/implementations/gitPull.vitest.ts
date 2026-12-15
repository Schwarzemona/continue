// File name: gitPull.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { expect, test } from "vitest";
import { gitPullImpl } from "./gitPull";
import { gitCommands, makeGitExtras } from "./gitTestMocks";

function makePullExtras(status = "") {
  return makeGitExtras((command) => {
    if (command.includes("status --porcelain")) {
      return [status, ""];
    }
    if (command.includes("pull")) {
      return ["", "Updating abc1234..def5678\nFast-forward"];
    }
    return ["", ""];
  });
}

test("gitPullImpl uses fast-forward only by default", async () => {
  const { extras, calls } = makePullExtras();

  const result = await gitPullImpl({}, extras);

  expect(
    gitCommands(calls).some((command) => command.includes("pull --ff-only")),
  ).toBe(true);
  expect(result[0].content).toContain("Fast-forward");
});

test("gitPullImpl warns when the working tree is dirty", async () => {
  const { extras } = makePullExtras(" M src/a.ts");

  const result = await gitPullImpl({}, extras);

  expect(result[0].content).toContain("先にgit_commitしてください");
});

test("gitPullImpl supports rebase and merge modes", async () => {
  const { extras, calls } = makePullExtras();

  await gitPullImpl({ mode: "rebase" }, extras);
  await gitPullImpl({ mode: "merge" }, extras);

  const commands = gitCommands(calls);
  expect(commands.some((command) => command.includes("pull --rebase"))).toBe(
    true,
  );
  expect(commands.some((command) => command.includes("pull --no-ff"))).toBe(
    true,
  );
});

test("gitPullImpl passes an explicit remote and branch", async () => {
  const { extras, calls } = makePullExtras();

  await gitPullImpl({ remote: "origin", branch: "main" }, extras);

  expect(
    gitCommands(calls).some((command) =>
      command.includes("pull --ff-only origin main"),
    ),
  ).toBe(true);
});

test("gitPullImpl rejects an unknown mode", async () => {
  const { extras, calls } = makePullExtras();

  await expect(gitPullImpl({ mode: "ort" }, extras)).rejects.toThrow(
    "modeはff-only/merge/rebaseのいずれかを指定してください",
  );
  expect(calls).toHaveLength(0);
});

test("gitPullImpl maps a rejected pull to a pull-specific hint", async () => {
  const { extras } = makeGitExtras((command) => {
    if (command.includes("status --porcelain")) {
      return ["", ""];
    }
    throw new Error("fatal: Not possible to fast-forward, aborting.");
  });

  await expect(gitPullImpl({}, extras)).rejects.toThrow(
    "fast-forwardできません。userに確認してください",
  );
});
