// File name: gitShow.ts
// © 2026 Schwarzemona All rights reserved.
import { fileURLToPath } from "node:url";
import type { ToolImpl } from ".";
import { getOptionalStringArg, getStringArg } from "../parseArgs";
import {
  assertValidRef,
  resolveGitRepoDir,
  runGit,
  toRepoRelativePath,
} from "./git";
import { throwIfFileExceedsReadTokenLimit } from "./readFileLimit";
import { resolveFileUri } from "./resolveFileUri";

export const gitShowImpl: ToolImpl = async (args, extras) => {
  const filepath = getStringArg(args, "filepath");
  const ref = assertValidRef(getOptionalStringArg(args, "ref") ?? "HEAD");
  const repo = await resolveGitRepoDir(
    extras.ide,
    getOptionalStringArg(args, "path"),
  );

  const fileUri = await resolveFileUri(extras.ide, filepath);
  const { stdout: repoRoot } = await runGit(
    extras.ide,
    ["rev-parse", "--show-toplevel"],
    repo.cwd,
  );
  const repoRelativePath = toRepoRelativePath(
    fileURLToPath(fileUri),
    repoRoot.trim(),
  );

  const { stdout } = await runGit(
    extras.ide,
    ["show", `${ref}:${repoRelativePath}`],
    repo.cwd,
  );

  await throwIfFileExceedsReadTokenLimit(
    stdout,
    extras.config.selectedModelByRole.chat,
  );

  return [
    {
      name: `${ref}: ${repoRelativePath}`,
      description: "コミット済みのファイル内容",
      content: stdout,
    },
  ];
};
