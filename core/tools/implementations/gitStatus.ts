// File name: gitStatus.ts
// © 2026 Schwarzemona All rights reserved.
import type { ToolImpl } from ".";
import { getOptionalStringArg } from "../parseArgs";
import { resolveGitRepoDir, runGit, truncateGitOutput } from "./git";

export const gitStatusImpl: ToolImpl = async (args, extras) => {
  const repo = await resolveGitRepoDir(
    extras.ide,
    getOptionalStringArg(args, "path"),
  );

  const { stdout } = await runGit(
    extras.ide,
    ["status", "--porcelain=v1", "-uall", "-b"],
    repo.cwd,
  );

  return [
    {
      name: "git status",
      description: repo.cwd,
      content: truncateGitOutput(stdout) || "変更はありません",
    },
  ];
};
