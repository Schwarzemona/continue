// File name: gitPull.ts
// © 2026 Schwarzemona All rights reserved.
import type { Tool } from "../..";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export const gitPullTool: Tool = {
  type: "function",
  displayTitle: "Git Pull",
  wouldLikeTo: "Gitをプルします",
  isCurrently: "Gitをプル中",
  hasAlready: "Gitプルの実行に成功",
  hasFailed: "Gitプルの実行に失敗",
  hasCanceled: "Gitプルの実行を中止しました",
  readonly: false,
  isInstant: true,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.GitPull,
    description: "リモートから取得して統合します。",
    parameters: {
      type: "object",
      properties: {
        remote: {
          type: "string",
          description: "取得元のリモート名。省略時はupstreamの設定に従います。",
        },
        branch: {
          type: "string",
          description: "取得するブランチ名。remoteの指定が必要です。",
        },
        mode: {
          type: "string",
          enum: ["ff-only", "merge", "rebase"],
          description: "統合方法。省略時はff-only。",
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
    prefix: `リモートとの差分取得には、${BuiltInToolNames.GitPull} ツールを使用してください。`,
    exampleArgs: [["mode", "rebase"]],
  },
  toolCallIcon: "ArrowDownTrayIcon",
};
