// File name: gitDiff.ts
// © 2026 Schwarzemona All rights reserved.
import type { Tool } from "../..";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export const gitDiffTool: Tool = {
  type: "function",
  displayTitle: "Git Diff",
  wouldLikeTo: "Git差分を取得します",
  isCurrently: "Git差分を取得中",
  hasAlready: "Git差分の取得に成功",
  hasFailed: "Git差分の取得に失敗",
  hasCanceled: "Git差分の取得を中止しました",
  readonly: true,
  isInstant: true,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.GitDiff,
    description: "指定rev(既定HEAD)とその作業ツリーの差分を取得します。",
    parameters: {
      type: "object",
      properties: {
        ref: {
          type: "string",
          description: "比較対象のref。省略時はHEAD。",
        },
        filepath: {
          type: "string",
          description: "特定のファイル・ディレクトリに絞る場合のパス。",
        },
        staged: {
          type: "boolean",
          description: "ステージ済み変更の差分を見る場合はtrue。",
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
    prefix: `HEAD比の差分や1ファイルの差分を見るには、${BuiltInToolNames.GitDiff} ツールを使用してください。既存の変更を壊さずに比較できます。`,
    exampleArgs: [["filepath", "path/to/the_file.ts"]],
  },
  toolCallIcon: "CodeBracketIcon",
};
