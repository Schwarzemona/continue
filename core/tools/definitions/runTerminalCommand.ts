// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import {
  evaluateTerminalCommandSecurity,
  ToolPolicy,
} from "@continuedev/terminal-security";
import os from "os";
import { Tool } from "../..";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

/**
 * Get the preferred shell for the current platform
 * @returns The preferred shell command or path
 */
function getPreferredShell(): string {
  const platform = os.platform();

  if (platform === "win32") {
    return "pwsh.exe";
  } else if (platform === "darwin") {
    return process.env.SHELL || "/bin/zsh";
  } else {
    // Linux and other Unix-like systems
    return process.env.SHELL || "/bin/bash";
  }
}

const PLATFORM_INFO = `${getPreferredShell()}での実行結果を返します。環境は${os.platform()}の${os.arch()}です。`;

const RUN_COMMAND_NOTES = `${PLATFORM_INFO}このツールは以前のコマンドを記憶しません。\
特別な権限や管理者権限を必要とするコマンドは実行できません。\
長い出力になるコマンドでは includePattern / tailLines / maxOutputBytes で返り値を絞り込めます。`;
//どこを編集するのかuserからわかりにくいことため、このツールでファイルの書き込みは行いません。\
//ファイル読み込みによって発火する仕組みがスキップされるため、このツールでファイル内容の読み込みは行いません。`;

export const runTerminalCommandTool: Tool = {
  type: "function",
  displayTitle: "Run Terminal Command",
  wouldLikeTo: "コマンドを実行:",
  isCurrently: "コマンドを実行中:",
  hasAlready: "コマンドを実行:",
  readonly: false,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.RunTerminalCommand,
    description: `${RUN_COMMAND_NOTES}`,
    parameters: {
      type: "object",
      required: ["command"],
      properties: {
        command: {
          type: "string",
          description: "入力する文字列。",
        },
        timeoutSeconds: {
          type: "number",
          description:
            "タイムアウト秒数(デフォルト30、1〜3600でクランプ)。ビルドやテストスイートなど時間のかかるコマンドは大きく、確実に失敗しそうなコマンドは小さく指定できます。",
        },
        workingDir: {
          type: "string",
          description:
            "コマンドを実行するディレクトリ。プロジェクトルートからの相対/絶対/チルダ/file:// が指定できます。未指定時はワークスペースルートです(cwd は呼び出し間で記憶されません)。",
        },
        includePattern: {
          type: "string",
          description:
            "この正規表現に一致する行のみを返り値に残します(コマンド自体の実行には影響しません)。",
        },
        tailLines: {
          type: "number",
          description:
            "返り値に含める末尾の行数。指定時は先頭側を省略し、末尾 N 行を返します。",
        },
        maxOutputBytes: {
          type: "number",
          description:
            "返り値出力の最大バイト数(デフォルト65536)。超過時は末尾を保持し先頭を切り捨てます。",
        },
        //waitForCompletion: {
        //  type: "boolean",
        //  description:
        //    "コマンドの完了を待ってから戻るかどうか(デフォルトはtrue)。falseに設定するとコマンドをバックグラウンドで実行します。",
        //},
      },
    },
  },
  defaultToolPolicy: "allowedWithoutPermission",
  evaluateToolCallPolicy: (
    basePolicy: ToolPolicy,
    parsedArgs: Record<string, unknown>,
  ): ToolPolicy => {
    return evaluateTerminalCommandSecurity(
      basePolicy,
      parsedArgs.command as string,
    );
  },
  systemMessageDescription: {
    prefix: `端末コマンドを実行するには、${BuiltInToolNames.RunTerminalCommand} ツールを使用してください。\n${RUN_COMMAND_NOTES}\nvitest や tsc のような長い出力になるコマンドでは、includePattern(例: "^(FAIL|PASS)|Tests\\s+:|Test Files\\s+:")や tailLines で絞り、タイムアウト(既定30秒)は timeoutSeconds で調整してください。\n例えば、git log を表示するには、次のように応答できます:`,
    exampleArgs: [["command", "git log"]],
  },
};
