// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { Tool } from "../..";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export const readCurrentlyOpenFileTool: Tool = {
  type: "function",
  displayTitle: "Read Currently Open File",
  wouldLikeTo: "現在開いているファイルを確認します",
  isCurrently: "現在開いているファイルを確認中",
  hasAlready: "現在開いているファイルの確認に成功",
  hasFailed: "現在開いているファイルの取得に失敗",
  hasCanceled: "ファイルの確認を中止しました",
  readonly: true,
  isInstant: true,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.ReadCurrentlyOpenFile,
    description: "IDEで現在開いているファイルの内容を返します。",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  defaultToolPolicy: "allowedWithoutPermission",
  systemMessageDescription: {
    prefix: `ユーザーが現在開いているファイルを確認するには、${BuiltInToolNames.ReadCurrentlyOpenFile} ツールを使用してください。\nユーザーがファイルについて尋ねているのにコードが見当たらない場合は、これを使用して現在のファイルを確認してください。`,
  },
  toolCallIcon: "DocumentTextIcon",
};
