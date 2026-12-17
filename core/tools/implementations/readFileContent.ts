// File name: readFileContent.ts
// © 2026 Schwarzemona All rights reserved.
import type { IDE } from "../..";
import { ContinueError, ContinueErrorReason } from "../../util/errors";

/**
 * Reads a file through the IDE, converting read failures into a
 * ContinueError(FileNotFound) with the tool-facing message format.
 */
export async function readFileOrThrow(
  ide: IDE,
  fileUri: string,
  filepath: string,
): Promise<string> {
  try {
    return await ide.readFile(fileUri);
  } catch (error) {
    throw new ContinueError(
      ContinueErrorReason.FileNotFound,
      `「${filepath}」を読み取れませんでした: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
