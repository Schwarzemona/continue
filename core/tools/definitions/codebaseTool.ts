// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { Tool } from "../..";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export const codebaseTool: Tool = {
  type: "function",
  displayTitle: "Codebase Search",
  wouldLikeTo: "{{{ query }}}をコードベースから検索します",
  isCurrently: "{{{ query }}}をコードベースから検索中",
  hasAlready: "{{{ query }}}のコードベース検索に成功",
  hasFailed: "{{{ query }}}のコードベース検索に失敗",
  hasCanceled: "コードベース検索を中止しました",
  readonly: true,
  isInstant: false,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.CodebaseTool,
    description: "自然言語で概念・実装箇所・設計意図を探す検索です。",
    parameters: {
      type: "object",
      required: ["query"],
      properties: {
        query: {
          type: "string",
          description: "コードベース内で検索する自然言語。",
        },
      },
    },
  },
  defaultToolPolicy: "allowedWithoutPermission",
  systemMessageDescription: {
    prefix: `コードベースを意味検索するには、自然言語のクエリを使用して ${BuiltInToolNames.CodebaseTool} ツールを使用してください。例えば、認証ロジックを見つけるには、次のように応答します:`,
    exampleArgs: [
      ["query", "How is user authentication handled in this codebase?"],
    ],
  },
};
