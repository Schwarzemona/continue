// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { DiffLine } from "..";
import { NEXT_EDIT_MODELS } from "../llm/constants";

export function isNextEditTest(): boolean {
  const enabled = process.env.NEXT_EDIT_TEST_ENABLED;

  if (enabled === "false") {
    return false;
  }

  if (enabled === "true") {
    return true;
  }

  return false;
}

export function isWhitespaceOnlyDeletion(diffLines: DiffLine[]): boolean {
  return diffLines.every(
    (diff) =>
      diff.type === "old" &&
      (diff.line.trim() === "" || /^\s+$/.test(diff.line)),
  );
}

export function convertNextEditModelNameToEnum(
  modelName: string,
): NEXT_EDIT_MODELS | undefined {
  const nextEditModels = Object.values(NEXT_EDIT_MODELS);

  return nextEditModels.find((model) => modelName.includes(model));
}

/**
 * mercury-coder は独自の出力形式を要求するため専用扱い、
 * それ以外のモデルはすべて Instinct の編集プロンプト形式を汎用として使う。
 */
export function selectNextEditModelKind(modelName: string): NEXT_EDIT_MODELS {
  return modelName.toLowerCase().includes(NEXT_EDIT_MODELS.MERCURY_CODER)
    ? NEXT_EDIT_MODELS.MERCURY_CODER
    : NEXT_EDIT_MODELS.INSTINCT;
}
