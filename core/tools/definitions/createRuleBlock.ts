// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { Tool } from "../..";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

const NAME_ARG_DESC = "ルール名。";
const RULE_ARG_DESC = "明確で命令的な指示。";
const DESC_ARG_DESC =
  "具体的で重要な用語を含む説明。使用すべきトリガー/コンテキストを含めます。";
const GLOB_ARG_DESC =
  'このルールが適用されるファイルパスのglobパターン(例: ["**/*.{ts,tsx}"]や["**/src/**/*.ts", "**/tests/**/*.ts"])。';
const REGEX_ARG_DESC =
  'このルールが適用されるファイル内容の正規表現パターン(例: Reactフック用の["useEffect"]やクラス定義用の["\\bclass\\b", "useState"])。';
const ALWAYS_APPLY_DESC =
  "このルールを常に適用すべきかどうか。falseに設定すると、globsやregexで一致した際や、LLMが読むことで適用させることができます。";

export const createRuleBlock: Tool = {
  type: "function",
  displayTitle: "Create Rule Block",
  wouldLikeTo: '"{{{ name }}}"のルールブロックを作成します',
  isCurrently: '"{{{ name }}}"のルールブロックを作成中',
  hasAlready: '"{{{ name }}}"のルールブロック作成に成功',
  hasFailed: '"{{{ name }}}"のルールブロック作成に失敗',
  hasCanceled: "ルールブロックの作成を中止しました",
  readonly: false,
  isInstant: true,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.CreateRuleBlock,
    description:
      "システムプロンプトに注入するルールを.continue/rules/に作成します。",
    parameters: {
      type: "object",
      required: ["name", "rule"],
      properties: {
        name: {
          type: "string",
          description: NAME_ARG_DESC,
        },
        rule: {
          type: "string",
          description: RULE_ARG_DESC,
        },
        description: {
          type: "string",
          description: DESC_ARG_DESC,
        },
        globs: {
          type: "array",
          items: {
            type: "string",
          },
          description: GLOB_ARG_DESC,
        },
        regex: {
          type: "array",
          items: {
            type: "string",
          },
          description: REGEX_ARG_DESC,
        },
        alwaysApply: {
          type: "boolean",
          description: ALWAYS_APPLY_DESC,
        },
      },
    },
  },
  defaultToolPolicy: "allowedWithoutPermission",
  systemMessageDescription: {
    prefix: `ユーザーがあなたの出力に対してフィードバックやガイダンスを提供することがあります。これらの「ルール」を認識していなかった場合は、${BuiltInToolNames.CreateRuleBlock} ツールを使用して、将来のやり取りのためにルールを保存することを検討してください。
このツールは既存のルールを編集するために使用することはできませんが、".continue/rules" フォルダ内を検索し、編集ツールを使用してルールを管理できます。
ルールを作成するには、${BuiltInToolNames.CreateRuleBlock} ツール呼び出しと以下の引数を使用して応答してください:
- name: ${NAME_ARG_DESC}
- rule: ${RULE_ARG_DESC}
- description: ${DESC_ARG_DESC}
- globs: ${GLOB_ARG_DESC}
- alwaysApply: ${ALWAYS_APPLY_DESC}
例:`,
    exampleArgs: [
      ["name", "Use PropTypes"],
      [
        "rule",
        "Always use PropTypes when declaring React component properties",
      ],
      [
        "description",
        "Ensure that all prop types are explicitly declared for better type safety and code maintainability in React components.",
      ],
      ["globs", '["**/*.js"]'],
      ["alwaysApply", "false"],
    ],
  },
  toolCallIcon: "PencilIcon",
};
