// File name: gitCommit.ts
// © 2026 Schwarzemona All rights reserved.
import type { ToolImpl } from ".";
import { ContinueError, ContinueErrorReason } from "../../util/errors";
import { getOptionalStringArg, getStringArg } from "../parseArgs";
import {
  commitWithMessageFile,
  gitSummaryItem,
  hasUnmerged,
  invalidateDiffCache,
  parsePorcelainStatus,
  resolveGitRepoDir,
  runGit,
} from "./git";

export function getCommitPaths(
  args: Record<string, unknown> | undefined,
): string[] {
  if (args?.paths === undefined) {
    return [];
  }
  if (!Array.isArray(args.paths)) {
    throw new ContinueError(
      ContinueErrorReason.Unspecified,
      "pathsは文字列の配列で指定してください",
    );
  }
  return args.paths.filter(
    (path: unknown): path is string =>
      typeof path === "string" && path.trim().length > 0,
  );
}

export const gitCommitImpl: ToolImpl = async (args, extras) => {
  const message = getStringArg(args, "message");
  const paths = getCommitPaths(args);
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

  if (paths.length === 0 && entries.some((entry) => entry.status === "??")) {
    throw new ContinueError(
      ContinueErrorReason.CommandExecutionFailed,
      `未追跡ファイルがあります: ${entries
        .filter((entry) => entry.status === "??")
        .map((entry) => entry.path)
        .join(", ")}\n→ 対象を絞るためpathsを指定してください`,
    );
  }

  await runGit(
    extras.ide,
    paths.length > 0 ? ["add", "--", ...paths] : ["add", "-u", "--"],
    repo.cwd,
  );

  const { stdout: stagedFiles } = await runGit(
    extras.ide,
    ["diff", "--staged", "--name-only"],
    repo.cwd,
  );
  if (!stagedFiles.trim()) {
    return [
      {
        name: "git commit",
        description: "",
        content:
          "ステージされた変更がありません。コミットは作成しませんでした。pathsが正しいかgit_statusを確認してください",
      },
    ];
  }

  await commitWithMessageFile(extras.ide, repo.cwd, message);
  invalidateDiffCache(extras.ide);

  const { stdout: head } = await runGit(
    extras.ide,
    ["log", "-1", "--pretty=format:%h %s"],
    repo.cwd,
  );

  return [
    {
      name: "コミット作成",
      description: "git log -1",
      content: `コミット: ${head}\nchanged files:\n${stagedFiles.trim()}`,
    },
    await gitSummaryItem(extras.ide, repo.cwd, "コミット後の状態"),
  ];
};
