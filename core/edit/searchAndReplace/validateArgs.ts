// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { IDE } from "../..";
import { ContinueError, ContinueErrorReason } from "../../util/errors";
import { resolveRelativePathInDir } from "../../util/ideUtils";

export async function validateSearchAndReplaceFilepath(
  filepath: unknown,
  ide: IDE,
) {
  if (typeof filepath !== "string" || filepath === "") {
    throw new ContinueError(
      ContinueErrorReason.FindAndReplaceMissingFilepath,
      "filepathが必要です",
    );
  }
  const resolvedFilepath = await resolveRelativePathInDir(filepath, ide);
  if (resolvedFilepath === undefined || resolvedFilepath === "") {
    throw new ContinueError(
      ContinueErrorReason.FileNotFound,
      `ファイル「${filepath}」は存在しません`,
    );
  }
  return resolvedFilepath;
}
