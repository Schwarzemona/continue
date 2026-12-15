// File name: gitBranch.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { expect, test } from "vitest";
import { gitBranchImpl } from "./gitBranch";
import { gitCommands, makeGitExtras } from "./gitTestMocks";

function makeBranchExtras() {
  return makeGitExtras((command) => {
    if (command.includes("rev-parse --abbrev-ref")) {
      return ["feature/x", ""];
    }
    return ["  main\n* feature/x\n", ""];
  });
}

test("gitBranchImpl lists local branches and reports the current one", async () => {
  const { extras, calls } = makeBranchExtras();

  const result = await gitBranchImpl({}, extras);

  expect(gitCommands(calls)[0]).toContain("branch");
  expect(gitCommands(calls)[0]).not.toContain(" -a ");
  expect(result[0].description).toBe("現在のブランチ: feature/x");
  expect(result[0].content).toBe("  main\n* feature/x");
});

test("gitBranchImpl includes remote branches when all is true", async () => {
  const { extras, calls } = makeBranchExtras();

  await gitBranchImpl({ all: true }, extras);

  expect(gitCommands(calls)[0]).toContain("branch -a");
});
