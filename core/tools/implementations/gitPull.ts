// File name: gitPull.ts
// © 2026 Schwarzemona All rights reserved.
import type { ToolImpl } from ".";
import type { ContextItem } from "../..";
import { ContinueError, ContinueErrorReason } from "../../util/errors";
import { getOptionalStringArg } from "../parseArgs";
import {
  assertValidRef,
  gitSummaryItem,
  invalidateDiffCache,
  parsePorcelainStatus,
  resolveGitRepoDir,
  runGit,
  trackedChanges,
} from "./git";

const PULL_MODES = ["ff-only", "merge", "rebase"] as const;

const MODE_ARGS: Record<string, string[]> = {
  "ff-only": ["--ff-only"],
  merge: ["--no-ff"],
  rebase: ["--rebase"],
};

export const gitPullImpl: ToolImpl = async (args, extras) => {
  const repo = await resolveGitRepoDir(
    extras.ide,
    getOptionalStringArg(args, "path"),
  );
  const mode = getOptionalStringArg(args, "mode") ?? "ff-only";
  if (!PULL_MODES.includes(mode as (typeof PULL_MODES)[number])) {
    throw new ContinueError(
      ContinueErrorReason.Unspecified,
      `modeは${PULL_MODES.join("/")}のいずれかを指定してください`,
    );
  }
  const remote = getOptionalStringArg(args, "remote");
  const branch = getOptionalStringArg(args, "branch");

  const { stdout: status } = await runGit(
    extras.ide,
    ["status", "--porcelain=v1", "-uall"],
    repo.cwd,
  );
  const dirty = trackedChanges(parsePorcelainStatus(status));

  const gitArgs = ["pull", ...MODE_ARGS[mode]];
  if (remote !== undefined && remote !== "") {
    gitArgs.push(assertValidRef(remote));
    if (branch !== undefined && branch !== "") {
      gitArgs.push(assertValidRef(branch));
    }
  }

  const { stdout, stderr } = await runGit(extras.ide, gitArgs, repo.cwd);
  invalidateDiffCache(extras.ide);

  const contextItems: ContextItem[] = [];
  if (dirty.length > 0) {
    contextItems.push({
      name: "git pull",
      description: "作業ツリーに未コミット変更があります",
      content: "統合が失敗した場合は、先にgit_commitしてください",
    });
  }

  contextItems.push({
    name: "git pull",
    description: `mode: ${mode}`,
    content:
      [stdout, stderr].filter((text) => text.trim()).join("\n") ||
      "更新はありません",
  });
  contextItems.push(await gitSummaryItem(extras.ide, repo.cwd, "取得後の状態"));

  return contextItems;
};
