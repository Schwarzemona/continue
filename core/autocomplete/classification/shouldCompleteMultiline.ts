// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { AutocompleteLanguageInfo } from "../constants/AutocompleteLanguageInfo";
import type { HelperVars } from "../util/HelperVars";

function shouldCompleteMultilineBasedOnLanguage(
  language: AutocompleteLanguageInfo,
  prefix: string,
  suffix: string,
) {
  return language.useMultiline?.({ prefix, suffix }) ?? true;
}

export function shouldCompleteMultiline(helper: HelperVars) {
  switch (helper.options.multilineCompletions) {
    case "always":
      return true;
    case "never":
      return false;
    case "auto":
      // 言語や文脈から判定する下のヒューリスティックへ進む
      break;
    default:
      break;
  }

  // Always single-line if an intellisense option is selected
  if (helper.input.selectedCompletionInfo) {
    return true;
  }

  // Don't complete multi-line for single-line comments
  if (
    helper.lang.singleLineComment !== undefined &&
    helper.lang.singleLineComment !== "" &&
    helper.fullPrefix
      .split("\n")
      .slice(-1)[0]
      ?.trimStart()
      .startsWith(helper.lang.singleLineComment)
  ) {
    return false;
  }

  return shouldCompleteMultilineBasedOnLanguage(
    helper.lang,
    helper.prunedPrefix,
    helper.prunedSuffix,
  );
}
