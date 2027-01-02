// File name: gitPush.ts
// © 2026 Schwarzemona All rights reserved.
import type { ToolImpl } from ".";
import { getBooleanArg, getOptionalStringArg } from "../parseArgs";
import {
  assertValidRef,
  getCurrentBranch,
  resolveGitRepoDir,
  runGit,
} from "./git";

export const gitPushImpl: ToolImpl = async (args, extras) => {
  const repo = await resolveGitRepoDir(
    extras.ide,
    getOptionalStringArg(args, "path"),
  );
  const remote = getOptionalStringArg(args, "remote");
  let branch = getOptionalStringArg(args, "branch");
  const setUpstream = getBooleanArg(args, "setUpstream") ?? false;
  const dryRun = getBooleanArg(args, "dryRun") ?? false;

  // --set-upstream はブランチ名が必須のため、現在のブランチを解決する
  if (setUpstream && (branch === undefined || branch === "")) {
    branch = await getCurrentBranch(extras.ide, repo.cwd);
  }

  const gitArgs = [
    "push",
    ...(dryRun ? ["--dry-run"] : []),
    ...(setUpstream ? ["--set-upstream"] : []),
  ];
  if (remote !== undefined && remote !== "") {
    gitArgs.push(assertValidRef(remote));
  }
  if (branch !== undefined && branch !== "") {
    gitArgs.push(assertValidRef(branch));
  }

  const { stdout, stderr } = await runGit(extras.ide, gitArgs, repo.cwd);

  return [
    {
      name: dryRun ? "git push (dry-run)" : "git push",
      description: `${remote ?? "upstream"} ${branch ?? ""}`.trim(),
      content:
        [stdout, stderr].filter((text) => text.trim()).join("\n") ||
        "送信結果はありません",
    },
  ];
};
