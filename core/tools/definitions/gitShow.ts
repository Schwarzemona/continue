// File name: gitShow.ts
// © 2026 Schwarzemona All rights reserved.
import type { Tool } from "../..";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export const gitShowTool: Tool = {
  type: "function",
  displayTitle: "Git Show",
  wouldLikeTo: "コミット済みの{{{ filepath }}}を読み取ります",
  isCurrently: "コミット済みの{{{ filepath }}}を読み取り中",
  hasAlready: "コミット済みの{{{ filepath }}}の読み取りに成功",
  hasFailed: "コミット済みファイルの読み取りに失敗",
  hasCanceled: "コミット済みファイルの読み取りを中止しました",
  readonly: true,
  isInstant: true,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.GitShow,
    description:
      "コミット済みのファイルの内容を返します。ファイル単位のみで、diffやcommit詳細の表示には使えません。",
    parameters: {
      type: "object",
      required: ["filepath"],
      properties: {
        filepath: {
          type: "string",
          description: "読み取るファイルのパス。",
        },
        ref: {
          type: "string",
          description: "対象のrev。省略時はHEAD。",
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
    prefix: `作業ツリーの編集前(HEAD版)の内容を読むには、${BuiltInToolNames.GitShow} ツールを使用してください。stashやブランチ切り替え不要でベースラインを確認できます。diffが見たいときは${BuiltInToolNames.GitDiff}を使用してください。`,
    exampleArgs: [
      ["filepath", "path/to/the_file.ts"],
      ["ref", "HEAD~1"],
    ],
  },
  toolCallIcon: "DocumentTextIcon",
};
