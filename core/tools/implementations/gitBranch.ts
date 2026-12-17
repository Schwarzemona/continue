// File name: gitBranch.ts
// © 2026 Schwarzemona All rights reserved.
import type { ToolImpl } from ".";
import { getBooleanArg, getOptionalStringArg } from "../parseArgs";
import {
  getCurrentBranch,
  resolveGitRepoDir,
  runGit,
  truncateGitOutput,
} from "./git";

export const gitBranchImpl: ToolImpl = async (args, extras) => {
  const repo = await resolveGitRepoDir(
    extras.ide,
    getOptionalStringArg(args, "path"),
  );
  const all = getBooleanArg(args, "all") ?? false;

  const { stdout } = await runGit(
    extras.ide,
    ["branch", ...(all ? ["-a"] : [])],
    repo.cwd,
  );
  const currentBranch = await getCurrentBranch(extras.ide, repo.cwd);

  return [
    {
      name: "git branch",
      description: `現在のブランチ: ${currentBranch}`,
      content: truncateGitOutput(stdout),
    },
  ];
};
