// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ToolPolicy } from "@continuedev/terminal-security";
import type { Tool } from "../..";
import type { ResolvedPath } from "../../util/pathResolver";
import { resolveInputPath } from "../../util/pathResolver";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";
import { evaluateFileAccessPolicy } from "../policies/fileAccess";

export const readFileRangeTool: Tool = {
  type: "function",
  displayTitle: "Read File Range",
  wouldLikeTo:
    "{{{ filepath }}}の{{{ startLine }}}-{{{ endLine }}}行目を読み込みます",
  isCurrently:
    "{{{ filepath }}}の{{{ startLine }}}-{{{ endLine }}}行目を読み込み中",
  hasAlready:
    "{{{ filepath }}}の{{{ startLine }}}-{{{ endLine }}}行目の読み込みに成功",
  hasFailed:
    "{{{ filepath }}}の{{{ startLine }}}-{{{ endLine }}}行目の読み込みに失敗",
  hasCanceled: "ファイルの読み込みを中止しました",
  readonly: true,
  isInstant: true,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.ReadFileRange,
    description: "既存のファイル内容から指定した範囲を返します。",
    parameters: {
      type: "object",
      required: ["filepath", "startLine", "endLine"],
      properties: {
        filepath: {
          type: "string",
          description:
            "読み込むファイルのパス。ワークスペースのルートからの相対パス(uriと絶対パスは使用できません)。",
        },
        startLine: {
          type: "number",
          description:
            "開始行番号(開始からの1始まり)。正の整数である必要があります。例: 1 = 1行目、10 = 10行目。",
        },
        endLine: {
          type: "number",
          description:
            "終了行番号(開始からの1始まり)。startLine以上の正の整数である必要があります。例: 10 = 10行目, 20 = 20行目。",
        },
      },
    },
  },
  systemMessageDescription: {
    prefix: `ファイルから特定の行範囲を読み込むには、${BuiltInToolNames.ReadFileRange} ツールを使用してください。正の行番号（開始からの1始まり）のみをサポートしています。`,
    exampleArgs: [
      ["filepath", "path/to/the_file.txt"],
      ["startLine", 10],
      ["endLine", 20],
    ],
  },
  defaultToolPolicy: "allowedWithoutPermission",
  toolCallIcon: "DocumentIcon",
  preprocessArgs: async (args, { ide }) => {
    const filepath = args.filepath as string;
    const resolvedPath = await resolveInputPath(ide, filepath);

    return {
      resolvedPath,
    };
  },
  evaluateToolCallPolicy: (
    basePolicy: ToolPolicy,
    _: Record<string, unknown>,
    processedArgs?: Record<string, unknown>,
  ): ToolPolicy => {
    const resolvedPath = processedArgs?.resolvedPath as
      ResolvedPath | null | undefined;
    if (!resolvedPath) return basePolicy;

    return evaluateFileAccessPolicy(basePolicy, resolvedPath.isWithinWorkspace);
  },
};
