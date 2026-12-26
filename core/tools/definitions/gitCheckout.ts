// File name: gitCheckout.ts
// © 2026 Schwarzemona All rights reserved.
import type { Tool } from "../..";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export const gitCheckoutTool: Tool = {
  type: "function",
  displayTitle: "Git Checkout",
  wouldLikeTo: "Gitブランチ{{{ ref }}}へ切り替えます",
  isCurrently: "Gitブランチ{{{ ref }}}へ切り替え中",
  hasAlready: "Gitブランチ{{{ ref }}}への切り替えに成功",
  hasFailed: "Gitブランチの切り替えに失敗",
  hasCanceled: "Gitブランチの切り替えを中止しました",
  readonly: false,
  isInstant: true,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.GitCheckout,
    description:
      "ブランチを切り替えます。createをtrueにすると新しいブランチを作成します。",
    parameters: {
      type: "object",
      required: ["ref"],
      properties: {
        ref: {
          type: "string",
          description: "切り替えるブランチ名。",
        },
        create: {
          type: "boolean",
          description: "新しいブランチを作成する場合はtrue。省略時はfalse。",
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
    prefix: `ブランチの切り替え・作成には、${BuiltInToolNames.GitCheckout} ツールを使用してください。`,
    exampleArgs: [
      ["ref", "feature/the-branch"],
      ["create", "true"],
    ],
  },
  toolCallIcon: "ArrowPathIcon",
};
