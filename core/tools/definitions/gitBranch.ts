// File name: gitBranch.ts
// © 2026 Schwarzemona All rights reserved.
import type { Tool } from "../..";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export const gitBranchTool: Tool = {
  type: "function",
  displayTitle: "Git Branch",
  wouldLikeTo: "Gitブランチ一覧を取得します",
  isCurrently: "Gitブランチ一覧を取得中",
  hasAlready: "Gitブランチ一覧の取得に成功",
  hasFailed: "Gitブランチ一覧の取得に失敗",
  hasCanceled: "Gitブランチ一覧の取得を中止しました",
  readonly: true,
  isInstant: true,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.GitBranch,
    description: "ブランチ一覧と現在のブランチを取得します。",
    parameters: {
      type: "object",
      properties: {
        all: {
          type: "boolean",
          description:
            "リモート追跡ブランチも含める場合はtrue。省略時はfalse。",
        },
        path: {
          type: "string",
          description:
            "gitを実行するディレクトリ(リポジトリの場所)。省略時はワークスペースルート。",
        },
      },
    },
  },
  defaultToolPolicy: "allowedWithoutPermission",
  systemMessageDescription: {
    prefix: `ブランチの一覧や現在のブランチを確認するには、${BuiltInToolNames.GitBranch} ツールを使用してください。`,
    exampleArgs: [["all", "true"]],
  },
  toolCallIcon: "CircleStackIcon",
};
