// File name: gitDiff.ts
// © 2026 Schwarzemona All rights reserved.
import type { ToolImpl } from ".";
import { getBooleanArg, getOptionalStringArg } from "../parseArgs";
import {
  assertValidRef,
  MAX_GIT_DIFF_LINES,
  resolveGitRepoDir,
  runGit,
  truncateGitOutput,
} from "./git";

export const gitDiffImpl: ToolImpl = async (args, extras) => {
  const repo = await resolveGitRepoDir(
    extras.ide,
    getOptionalStringArg(args, "path"),
  );
  const filepath = getOptionalStringArg(args, "filepath");
  const staged = getBooleanArg(args, "staged") ?? false;

  let label: string;
  const gitArgs = ["diff"];
  if (staged) {
    gitArgs.push("--staged");
    label = "ステージ済み変更";
  } else {
    const ref = assertValidRef(getOptionalStringArg(args, "ref") ?? "HEAD");
    gitArgs.push(ref);
    label = ref;
  }

  if (filepath !== undefined && filepath !== "") {
    gitArgs.push("--", filepath);
  }

  const { stdout } = await runGit(extras.ide, gitArgs, repo.cwd);

  return [
    {
      name: "git diff",
      description: `${label} との差分 (${repo.cwd})`,
      content:
        truncateGitOutput(stdout, MAX_GIT_DIFF_LINES) || "差分はありません",
    },
  ];
};
