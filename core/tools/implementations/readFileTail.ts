// File name: readFileTail.ts
// © 2026 Schwarzemona All rights reserved.
import type { ToolImpl } from ".";
import { ContinueError, ContinueErrorReason } from "../../util/errors";
import { getUriPathBasename } from "../../util/uri";
import { getNumberArg, getStringArg } from "../parseArgs";
import { readFileOrThrow } from "./readFileContent";
import { throwIfFileExceedsReadTokenLimit } from "./readFileLimit";
import { resolveFileUri } from "./resolveFileUri";

export const readFileTailImpl: ToolImpl = async (args, extras) => {
  const filepath = getStringArg(args, "filepath");
  const lines = getNumberArg(args, "lines");

  if (lines < 1) {
    throw new ContinueError(
      ContinueErrorReason.InvalidLineNumber,
      "linesは1以上である必要があります",
    );
  }

  const fileUri = await resolveFileUri(extras.ide, filepath);
  const content = await readFileOrThrow(extras.ide, fileUri, filepath);

  const allLines = content.split("\n");
  const tailLines = allLines.slice(-lines);
  const tailContent = tailLines.join("\n");

  await throwIfFileExceedsReadTokenLimit(
    tailContent,
    extras.config.selectedModelByRole.chat,
  );

  const startLine = allLines.length - tailLines.length + 1;
  return [
    {
      // `(start-end)` suffix in name enables GUI jump-to-line on click (see openContextItem)
      name: `${getUriPathBasename(fileUri)} (${startLine}-${allLines.length})`,
      description: `${filepath} (lines ${startLine}-${allLines.length} / 全${allLines.length}行)`,
      content: tailContent,
    },
  ];
};
