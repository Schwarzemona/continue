// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { Tool } from "../..";
import { validateSingleEdit } from "../../edit/searchAndReplace/findAndReplaceUtils";
import { executeFindAndReplace } from "../../edit/searchAndReplace/performReplace";
import { validateSearchAndReplaceFilepath } from "../../edit/searchAndReplace/validateArgs";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export interface SingleFindAndReplaceArgs {
  filepath: string;
  old_string: string;
  new_string: string;
  replace_all?: boolean;
}

export const singleFindAndReplaceTool: Tool = {
  type: "function",
  displayTitle: "Find and Replace",
  wouldLikeTo: "{{{ filepath }}}を編集します",
  isCurrently: "{{{ filepath }}}を編集中",
  hasAlready: "{{{ filepath }}}の編集に成功",
  hasFailed: "{{{ filepath }}}の編集に失敗",
  hasCanceled: "ファイルの編集を中止しました",
  group: BUILT_IN_GROUP_NAME,
  readonly: false,
  isInstant: false,
  function: {
    name: BuiltInToolNames.SingleFindAndReplace,
    description: `ファイル内で正確な文字列置換します。`,
    parameters: {
      type: "object",
      required: ["filepath", "old_string", "new_string"],
      properties: {
        filepath: {
          type: "string",
          description:
            "修正するファイルのパス。ワークスペースのルートからの相対パス。",
        },
        old_string: {
          type: "string",
          description:
            "置換するテキスト。インデントを正規化して一致判定します。",
        },
        new_string: {
          type: "string",
          description: "置換後のテキスト。",
        },
        replace_all: {
          type: "boolean",
          description:
            "ファイル内のold_stringのすべての出現箇所を置換するかどうか(デフォルトはfalse)。",
        },
      },
    },
  },
  systemMessageDescription: {
    prefix: `ファイル内で正確な文字列置換を行うには、filepath（ワークスペースのルートからの相対パス）と置換対象の文字列を指定して ${BuiltInToolNames.SingleFindAndReplace} ツールを使用してください。\n\n  例えば、次のように応答できます:`,
    exampleArgs: [
      ["filepath", "path/to/file.ts"],
      ["old_string", "const oldVariable = 'value'"],
      ["new_string", "const newVariable = 'updated'"],
      ["replace_all", "false"],
    ],
  },
  // editFile/createNewFile と同じく既定は自動承認。
  // 手動承認(差分の承認/却下)を使いたい場合は設定画面のツールポリシーで変更する。
  defaultToolPolicy: "allowedWithoutPermission",
  preprocessArgs: async (args, extras) => {
    const { oldString, newString, replaceAll } = validateSingleEdit(
      args.old_string,
      args.new_string,
      args.replace_all,
    );
    const fileUri = await validateSearchAndReplaceFilepath(
      args.filepath,
      extras.ide,
    );

    const editingFileContents = await extras.ide.readFile(fileUri);
    const newFileContents = executeFindAndReplace(
      editingFileContents,
      oldString,
      newString,
      replaceAll ?? false,
      0,
    );

    return {
      ...args,
      fileUri,
      editingFileContents,
      newFileContents,
    };
  },
};
