// File name: gitLog.ts
// © 2026 Schwarzemona All rights reserved.
import type { Tool } from "../..";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export const gitLogTool: Tool = {
  type: "function",
  displayTitle: "Git Log",
  wouldLikeTo: "Gitの履歴を取得します",
  isCurrently: "Gitの履歴を取得中",
  hasAlready: "Git履歴の取得に成功",
  hasFailed: "Git履歴の取得に失敗",
  hasCanceled: "Git履歴の取得を中止しました",
  readonly: true,
  isInstant: true,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.GitLog,
    description: "コミット履歴を取得します。",
    parameters: {
      type: "object",
      properties: {
        ref: {
          type: "string",
          description: "開始点となるref。省略時はHEAD。",
        },
        limit: {
          type: "number",
          description: "取得する件数。省略時は20、最大200。",
        },
        filepath: {
          type: "string",
          description: "特定のファイル・ディレクトリの履歴に絞る場合のパス。",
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
    prefix: `コミット履歴やコミットメッセージの書式を調べるには、${BuiltInToolNames.GitLog} ツールを使用してください。例:`,
    exampleArgs: [
      ["limit", 10],
      ["filepath", "path/to/the_file.ts"],
    ],
  },
  toolCallIcon: "ClockIcon",
};
