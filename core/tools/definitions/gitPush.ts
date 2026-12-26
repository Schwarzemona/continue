// File name: gitPush.ts
// © 2026 Schwarzemona All rights reserved.
import type { Tool } from "../..";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export const gitPushTool: Tool = {
  type: "function",
  displayTitle: "Git Push",
  wouldLikeTo: "Gitをプッシュします",
  isCurrently: "Gitをプッシュ中",
  hasAlready: "Gitプッシュの実行に成功",
  hasFailed: "Gitプッシュの実行に失敗",
  hasCanceled: "Gitプッシュの実行を中止しました",
  readonly: false,
  isInstant: true,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.GitPush,
    description: "コミットをリモートへ送信します。",
    parameters: {
      type: "object",
      properties: {
        remote: {
          type: "string",
          description: "送信先のリモート名。省略時はupstreamの設定に従います。",
        },
        branch: {
          type: "string",
          description: "送信するブランチ名。省略時は現在のブランチ。",
        },
        setUpstream: {
          type: "boolean",
          description: "upstreamを設定する場合はtrue。省略時はfalse。",
        },
        dryRun: {
          type: "boolean",
          description: "実際に送信せず結果のみ確認する場合はtrue。",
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
    prefix: `リモートへの送信には、${BuiltInToolNames.GitPush} ツールを使用してください。`,
    exampleArgs: [["dryRun", "true"]],
  },
  toolCallIcon: "ArrowUpTrayIcon",
};
