// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { Tool } from "../..";
import { validateMultiEdit } from "../../edit/searchAndReplace/multiEditValidation";
import { executeMultiFindAndReplace } from "../../edit/searchAndReplace/performReplace";
import { validateSearchAndReplaceFilepath } from "../../edit/searchAndReplace/validateArgs";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export interface EditOperation {
  old_string: string;
  new_string: string;
  replace_all?: boolean;
}

export interface MultiEditArgs {
  filepath: string;
  edits: EditOperation[];
}

export const multiEditTool: Tool = {
  type: "function",
  displayTitle: "Multi Edit",
  wouldLikeTo: "{{{ filepath }}}を編集します",
  isCurrently: "{{{ filepath }}}を編集中",
  hasAlready: "{{{ filepath }}}の編集に成功",
  hasFailed: "{{{ filepath }}}の編集に失敗",
  hasCanceled: "ファイルの編集を中止しました",
  group: BUILT_IN_GROUP_NAME,
  readonly: false,
  isInstant: false,
  function: {
    name: BuiltInToolNames.MultiEdit,
    description: `単一のファイルに対して複数の編集を行います。`,
    parameters: {
      type: "object",
      required: ["filepath", "edits"],
      properties: {
        filepath: {
          type: "string",
          description:
            "編集するファイルのパス。ワークスペースのルートからの相対パス。",
        },
        edits: {
          type: "array",
          description: "ファイルに対して順次実行する編集操作の配列。",
          items: {
            type: "object",
            required: ["old_string", "new_string"],
            properties: {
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
      },
    },
  },
  systemMessageDescription: {
    prefix: `単一のファイルに対して複数の編集を行うには、filepath（ワークスペースのルートからの相対パス）とeditsの配列を使用して ${BuiltInToolNames.MultiEdit} ツールを使用してください。\n\n  例えば、次のように応答できます:`,
    exampleArgs: [
      ["filepath", "path/to/file.ts"],
      [
        "edits",
        `[
  { "old_string": "const oldVar = 'value'", "new_string": "const newVar = 'updated'" },
  { "old_string": "oldFunction()", "new_string": "newFunction()", "replace_all": true }
]`,
      ],
    ],
  },
  // editFile/createNewFile と同じく既定は自動承認。
  // 手動承認(差分の承認/却下)を使いたい場合は設定画面のツールポリシーで変更する。
  defaultToolPolicy: "allowedWithoutPermission",
  preprocessArgs: async (args, extras) => {
    const { edits } = validateMultiEdit(args);
    const fileUri = await validateSearchAndReplaceFilepath(
      args.filepath,
      extras.ide,
    );

    const editingFileContents = await extras.ide.readFile(fileUri);
    const newFileContents = executeMultiFindAndReplace(
      editingFileContents,
      edits,
    );

    return {
      ...args,
      fileUri,
      editingFileContents,
      newFileContents,
    };
  },
};
