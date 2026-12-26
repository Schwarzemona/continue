// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { Tool } from "../..";

import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export const searchWebTool: Tool = {
  type: "function",
  displayTitle: "Search Web",
  wouldLikeTo: '"{{{ query }}}"をウェブ検索します',
  isCurrently: '"{{{ query }}}"をウェブ検索中',
  hasAlready: '"{{{ query }}}"のウェブ検索に成功',
  hasFailed: '"{{{ query }}}"のウェブ検索に失敗',
  hasCanceled: "ウェブ検索を中止しました",
  readonly: true,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.SearchWeb,
    description: "ウェブ検索結果を返します。",
    parameters: {
      type: "object",
      required: ["query"],
      properties: {
        query: {
          type: "string",
          description: "自然言語による検索クエリ。",
        },
      },
    },
  },
  defaultToolPolicy: "allowedWithoutPermission",
  systemMessageDescription: {
    prefix: `ウェブを検索するには、自然言語のクエリを使用して ${BuiltInToolNames.SearchWeb} ツールを使用してください。例えば、現在の天気を検索するには、次のように応答します:`,
    exampleArgs: [["query", "What is the current weather in San Francisco?"]],
  },
  toolCallIcon: "GlobeAltIcon",
};
