import { Tool } from "../..";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export const gitCommitTool: Tool = {
  type: "function",
  displayTitle: "Git Commit",
  wouldLikeTo: "Gitコミット{{{ message }}}を作成します",
  isCurrently: "Gitコミット{{{ message }}}を作成中",
  hasAlready: "Gitコミット{{{ message }}}を作成しました",
  readonly: false,
  isInstant: true,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.GitCommit,
    description:
      "変更をコミットします。pathsを省略すると追跡済み変更のみstageします。",
    parameters: {
      type: "object",
      required: ["message"],
      properties: {
        message: {
          type: "string",
          description: "コミットメッセージ。",
        },
        paths: {
          type: "array",
          items: { type: "string" },
          description:
            "stageするパスの一覧。未追跡ファイルを含めるときは必ず明示してください。",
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
      ["message", "docs: テーマファイルを更新"],
      ["paths", '["path/to/the_file.ts"]'],
    ],
  },
  toolCallIcon: "CheckCircleIcon",
};
