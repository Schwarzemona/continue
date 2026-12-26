// File name: readGrepFile.ts
// © 2026 Schwarzemona All rights reserved.
import type { Tool } from "../..";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export const readGrepFileTool: Tool = {
  type: "function",
  displayTitle: "Read Grep File",
  wouldLikeTo:
    "{{{ filepath }}}内で'{{{ pattern }}}'に一致する行を読み取ります",
  isCurrently: "{{{ filepath }}}内で'{{{ pattern }}}'に一致する行を読み取り中",
  hasAlready:
    "{{{ filepath }}}内で'{{{ pattern }}}'に一致する行の読み取りに成功",
  hasFailed:
    "{{{ filepath }}}内で'{{{ pattern }}}'に一致する行の読み取りに失敗",
  hasCanceled: "ファイル内の読み取りを中止しました",
  readonly: true,
  isInstant: true,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.ReadGrepFile,
    description:
      "指定されたファイル内で正規表現に一致した行を、行番号付きの内容として返します。",
    parameters: {
      type: "object",
      required: ["filepath", "pattern"],
      properties: {
        filepath: {
          type: "string",
          description:
            "検索するファイルのパス。プロジェクトルートからの相対パス、絶対パス、チルダパス(~/...)、またはfile://URIが指定できます。",
        },
        pattern: {
          type: "string",
          description: "検索する正規表現パターン。",
        },
      },
    },
  },
  defaultToolPolicy: "allowedWithoutPermission",
  systemMessageDescription: {
    prefix: `1つのファイル内で正規表現に一致する行の内容を行番号付きで得るには、${BuiltInToolNames.ReadGrepFile} ツールを使用してください。例:`,
    exampleArgs: [
      ["filepath", "path/to/the_file.ts"],
      ["pattern", "functionName"],
    ],
  },
  toolCallIcon: "MagnifyingGlassIcon",
};
