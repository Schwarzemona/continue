// File name: gitCheckout.ts
// © 2026 Schwarzemona All rights reserved.
import type { ToolImpl } from ".";
import { ContinueError, ContinueErrorReason } from "../../util/errors";
import {
  getBooleanArg,
  getOptionalStringArg,
  getStringArg,
} from "../parseArgs";
import {
  assertValidRef,
  gitSummaryItem,
  hasUnmerged,
  invalidateDiffCache,
  parsePorcelainStatus,
  resolveGitRepoDir,
  runGit,
  trackedChanges,
} from "./git";

export const gitCheckoutImpl: ToolImpl = async (args, extras) => {
  const ref = assertValidRef(getStringArg(args, "ref"));
  const create = getBooleanArg(args, "create") ?? false;
  const repo = await resolveGitRepoDir(
    extras.ide,
    getOptionalStringArg(args, "path"),
  );

  const { stdout } = await runGit(
    extras.ide,
    ["status", "--porcelain=v1", "-uall"],
    repo.cwd,
  );
  const entries = parsePorcelainStatus(stdout);

  if (hasUnmerged(entries)) {
    throw new ContinueError(
      ContinueErrorReason.CommandExecutionFailed,
      "コンフリクト中のファイルがあります。解決はuserへ依頼してください",
    );
  }
  if (!create && trackedChanges(entries).length > 0) {
    throw new ContinueError(
      ContinueErrorReason.CommandExecutionFailed,
      "未コミットの変更があるためブランチを切り替えられません。先にgit_commitしてください",
    );
  }

  await runGit(
    extras.ide,
    create ? ["checkout", "-b", ref] : ["checkout", ref],
    repo.cwd,
  );
  invalidateDiffCache(extras.ide);

  return [
    {
      name: "git checkout",
      description: create
        ? `ブランチ ${ref} を作成して切り替え`
        : `ブランチ ${ref} へ切り替え`,
      content: "切り替え完了",
    },
    await gitSummaryItem(extras.ide, repo.cwd, "切り替え後の状態"),
  ];
};
