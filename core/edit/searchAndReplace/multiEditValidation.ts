// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { EditOperation } from "../../tools/definitions/multiEdit";
import { ContinueError, ContinueErrorReason } from "../../util/errors";
import { validateSingleEdit } from "./findAndReplaceUtils";

/**
 * Validates multi-edit arguments and all edits in a single pass
 * @param args - The arguments object containing the edits array
 * @returns Validated edits array
 * @throws ContinueError if validation fails
 */
export function validateMultiEdit(args: unknown): {
  edits: EditOperation[];
} {
  if (typeof args !== "object" || !args || !("edits" in args)) {
    throw new ContinueError(
      ContinueErrorReason.MultiEditEditsArrayRequired,
      "引数が無効です",
    );
  }

  // Validate that edits is a non-empty array
  if (!Array.isArray(args.edits)) {
    throw new ContinueError(
      ContinueErrorReason.MultiEditEditsArrayRequired,
      "edits配列が必要です",
    );
  }
  const edits: unknown[] = args.edits;

  if (edits.length === 0) {
    throw new ContinueError(
      ContinueErrorReason.MultiEditEditsArrayEmpty,
      "edits配列には1つ以上の編集が必要です",
    );
  }

  // Validate each individual edit
  const validatedEdits: EditOperation[] = [];
  for (let i = 0; i < edits.length; i++) {
    const edit: unknown = edits[i];
    const fields: Record<string, unknown> =
      typeof edit === "object" && edit !== null
        ? (edit as Record<string, unknown>)
        : {};

    // Use existing single edit validation
    const { oldString, newString, replaceAll } = validateSingleEdit(
      fields.old_string,
      fields.new_string,
      fields.replace_all,
      i,
    );

    // Only the first edit can have empty old_string (for insertion at beginning)
    if (i > 0 && oldString === "") {
      throw new ContinueError(
        ContinueErrorReason.FindAndReplaceNonFirstEmptyOldString,
        `old_stringを空にすることはできません`,
      );
    }

    validatedEdits.push({
      old_string: oldString,
      new_string: newString,
      replace_all: replaceAll,
    });
  }

  return { edits: validatedEdits };
}
