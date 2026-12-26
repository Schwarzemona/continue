// File name: gitCommit.ts
// © 2026 Schwarzemona All rights reserved.
import type { Tool } from "../..";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export const gitCommitTool: Tool = {
  type: "function",
  displayTitle: "Git Commit",
  wouldLikeTo: "Gitコミット{{{ message }}}を作成します",
  isCurrently: "Gitコミット{{{ message }}}を作成中",
  hasAlready: "Gitコミット{{{ message }}}の作成に成功",
  hasFailed: "Gitコミットの作成に失敗",
  hasCanceled: "Gitコミットの作成を中止しました",
  readonly: false,
  isInstant: true,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.GitCommit,
    description: "変更をコミットします。",
    parameters: {
      type: "object",
      required: ["message"],
      properties: {
        message: {
          type: "string",
          description:
            "コミットメッセージ。\nによる複数行(1行目=概要、空行、本文)が可能です。",
        },
        paths: {
          type: "array",
          items: { type: "string" },
          description:
            "ステージするパスの一覧。省略すると追跡済み変更のみステージします。",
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
    prefix: `コミットには、${BuiltInToolNames.GitCommit} ツールを使用してください。`,
    exampleArgs: [
      [
        "message",
        "docs: テーマファイルを更新\n\n- 実施記録を追記\n- アーカイブ手順を明記",
      ],
      ["paths", '["path/to/the_file.ts"]'],
    ],
  },
  toolCallIcon: "CheckCircleIcon",
};
