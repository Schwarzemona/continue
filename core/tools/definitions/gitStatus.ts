// File name: gitStatus.ts
// © 2026 Schwarzemona All rights reserved.
import type { Tool } from "../..";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export const gitStatusTool: Tool = {
  type: "function",
  displayTitle: "Git Status",
  wouldLikeTo: "Gitの状態を取得します",
  isCurrently: "Gitの状態を取得中",
  hasAlready: "Gitの状態取得に成功",
  hasFailed: "Gitの状態取得に失敗",
  hasCanceled: "Git状態の取得を中止しました",
  readonly: true,
  isInstant: true,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.GitStatus,
    description:
      "作業ツリーの状態(ブランチ・変更・未追跡ファイル)を取得します。",
    parameters: {
      type: "object",
      properties: {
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
    prefix: `未コミット変更や未追跡ファイル、現在のブランチを知るには、${BuiltInToolNames.GitStatus} ツールを使用してください。`,
    exampleArgs: [["path", "path/to/the_repo"]],
  },
  toolCallIcon: "ClipboardIcon",
};
