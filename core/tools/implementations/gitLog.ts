// File name: gitLog.ts
// © 2026 Schwarzemona All rights reserved.
import type { ToolImpl } from ".";
import { getNumberArg, getOptionalStringArg } from "../parseArgs";
import {
  assertValidRef,
  resolveGitRepoDir,
  runGit,
  truncateGitOutput,
} from "./git";

export const DEFAULT_GIT_LOG_LIMIT = 20;
export const MAX_GIT_LOG_LIMIT = 200;

export function getGitLogLimit(
  args: Record<string, unknown> | undefined,
): number {
  if (args?.limit === undefined) {
    return DEFAULT_GIT_LOG_LIMIT;
  }
  const limit = getNumberArg(args, "limit");
  return Math.min(Math.max(limit, 1), MAX_GIT_LOG_LIMIT);
}

export const gitLogImpl: ToolImpl = async (args, extras) => {
  const repo = await resolveGitRepoDir(
    extras.ide,
    getOptionalStringArg(args, "path"),
  );
  const ref = assertValidRef(getOptionalStringArg(args, "ref") ?? "HEAD");
  const filepath = getOptionalStringArg(args, "filepath");

  const gitArgs = [
    "log",
    "-n",
    String(getGitLogLimit(args)),
    "--pretty=format:%h %ad %an %s",
    "--date=short",
    ref,
  ];
  if (filepath !== undefined && filepath !== "") {
    gitArgs.push("--", filepath);
  }

  const { stdout } = await runGit(extras.ide, gitArgs, repo.cwd);

  return [
    {
      name: "git log",
      description: `${ref} (${repo.cwd})`,
      content: truncateGitOutput(stdout) || "コミットが見つかりません",
    },
  ];
};
