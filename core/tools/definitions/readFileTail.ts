// File name: readFileTail.ts
// © 2026 Schwarzemona All rights reserved.
import type { Tool } from "../..";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export const readFileTailTool: Tool = {
  type: "function",
  displayTitle: "Read File Tail",
  wouldLikeTo: "{{{ filepath }}}の末尾{{{ lines }}}行を読み取ります",
  isCurrently: "{{{ filepath }}}の末尾{{{ lines }}}行を読み取り中",
  hasAlready: "{{{ filepath }}}の末尾{{{ lines }}}行の読み取りに成功",
  hasFailed: "{{{ filepath }}}の末尾{{{ lines }}}行の読み取りに失敗",
  hasCanceled: "ファイルの読み取りを中止しました",
  readonly: true,
  isInstant: true,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.ReadFileTail,
    description: "既存のファイルの末尾の数行を返します。",
    parameters: {
      type: "object",
      required: ["filepath", "lines"],
      properties: {
        filepath: {
          type: "string",
          description:
            "読み取るファイルのパス。プロジェクトルートからの相対パス、絶対パス、チルダパス(~/...)、またはfile://URIが指定できます。",
        },
        lines: {
          type: "number",
          description: "末尾から読み取る行数。",
        },
      },
    },
  },
  defaultToolPolicy: "allowedWithoutPermission",
  systemMessageDescription: {
    prefix: `ファイルの末尾を読むには、${BuiltInToolNames.ReadFileTail} ツールを使用してください。例:`,
    exampleArgs: [
      ["filepath", "path/to/the_file.log"],
      ["lines", 50],
    ],
  },
  toolCallIcon: "DocumentTextIcon",
};
