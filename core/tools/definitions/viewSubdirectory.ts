// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ToolPolicy } from "@continuedev/terminal-security";
import type { Tool } from "../..";
import type { ResolvedPath } from "../../util/pathResolver";
import { resolveInputPath } from "../../util/pathResolver";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";
import { evaluateFileAccessPolicy } from "../policies/fileAccess";

export const viewSubdirectoryTool: Tool = {
  type: "function",
  displayTitle: "View Subdirectory",
  wouldLikeTo: '"{{{ directory_path }}}"のマップを取得します',
  isCurrently: '"{{{ directory_path }}}"のマップを取得中',
  hasAlready: '"{{{ directory_path }}}"のマップを取得しました',
  readonly: true,
  group: BUILT_IN_GROUP_NAME,
  isInstant: true,
  function: {
    name: BuiltInToolNames.ViewSubdirectory,
    description: "サブディレクトリの内容を返します。",
    parameters: {
      type: "object",
      required: ["directory_path"],
      properties: {
        directory_path: {
          type: "string",
          description: "表示するサブディレクトリのパス。",
        },
      },
    },
  },
  systemMessageDescription: {
    prefix: `プロジェクト内の特定のフォルダのマップを表示するには、${BuiltInToolNames.ViewSubdirectory} ツールを使用できます。これにより、フォルダの構造と構成の視覚的な表現が提供されます。`,
    exampleArgs: [["directory_path", "path/to/subdirectory"]],
  },
  defaultToolPolicy: "allowedWithoutPermission",
  toolCallIcon: "FolderOpenIcon",
  preprocessArgs: async (args, { ide }) => {
    const directoryPath = args.directory_path as string;
    const resolvedPath = await resolveInputPath(ide, directoryPath);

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
