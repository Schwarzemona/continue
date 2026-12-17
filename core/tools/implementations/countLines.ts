// File name: countLines.ts
// © 2026 Schwarzemona All rights reserved.
import type { ToolImpl } from ".";
import { getStringArg } from "../parseArgs";
import { readFileOrThrow } from "./readFileContent";
import { resolveFileUri } from "./resolveFileUri";

export const countLinesImpl: ToolImpl = async (args, extras) => {
  const filepath = getStringArg(args, "filepath");
  const fileUri = await resolveFileUri(extras.ide, filepath);
  const content = await readFileOrThrow(extras.ide, fileUri, filepath);

  const lineCount = content === "" ? 0 : content.split("\n").length;

  return [
    {
      name: `ファイル行数`,
      description: "総行数",
      content: String(lineCount),
    },
  ];
};
