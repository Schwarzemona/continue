// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ContextItem, ToolCallState } from "core";
import { BuiltInToolNames } from "core/tools/builtIn";
import { ContinueError, ContinueErrorReason } from "core/util/errors";
import type { IIdeMessenger } from "../../context/IdeMessenger";
import type { AppThunkDispatch, RootState } from "../../redux/store";
import { askQuestionImpl } from "./askQuestionImpl";
import { editToolImpl } from "./editImpl";
import { multiEditImpl } from "./multiEditImpl";
import { singleFindAndReplaceImpl } from "./singleFindAndReplaceImpl";

export interface ClientToolExtras {
  getState: () => RootState;
  dispatch: AppThunkDispatch;
  ideMessenger: IIdeMessenger;
}

export interface ClientToolOutput {
  output: ContextItem[] | undefined;
  respondImmediately: boolean;
}

export interface ClientToolResult extends ClientToolOutput {
  error?: ContinueError;
}

export type ClientToolImpl = (
  args: Record<string, unknown>,
  toolCallId: string,
  extras: ClientToolExtras,
) => Promise<ClientToolOutput>;

// クライアント実行ツールと core 実行ツールの全種を switch で列挙しており complexity 43。
// 網羅列挙自体が目的のため、閾値超過を明示して許容する。
// eslint-disable-next-line complexity
export async function callClientTool(
  toolCallState: ToolCallState,
  extras: ClientToolExtras,
): Promise<ClientToolResult> {
  const { toolCall } = toolCallState;
  // parsedArgs は LLM 応答由来で型上 any のため、オブジェクトでなければ空として扱う
  const rawParsedArgs: unknown = toolCallState.parsedArgs;
  const parsedArgs: Record<string, unknown> =
    typeof rawParsedArgs === "object" && rawParsedArgs !== null
      ? (rawParsedArgs as Record<string, unknown>)
      : {};
  try {
    let output: ClientToolOutput;
    // `function.name` は LLM 応答由来の文字列。case は組み込みツール名の enum で
    // 列挙しているため、比較を enum 同士へ絞る。想定外の名前は default で例外化する。
    switch (toolCall.function.name as BuiltInToolNames) {
      case BuiltInToolNames.EditExistingFile:
        output = await editToolImpl(parsedArgs, toolCall.id, extras);
        break;
      case BuiltInToolNames.SingleFindAndReplace:
        output = await singleFindAndReplaceImpl(
          parsedArgs,
          toolCall.id,
          extras,
        );
        break;
      case BuiltInToolNames.MultiEdit:
        output = await multiEditImpl(parsedArgs, toolCall.id, extras);
        break;
      case BuiltInToolNames.AskQuestion:
        output = await askQuestionImpl(parsedArgs, toolCall.id, extras);
        break;
      // core 側で実行されるツールはクライアントでは実行できない
      case BuiltInToolNames.CodebaseTool:
      case BuiltInToolNames.CountLines:
      case BuiltInToolNames.CreateDir:
      case BuiltInToolNames.CreateNewFile:
      case BuiltInToolNames.CreateRuleBlock:
      case BuiltInToolNames.FetchUrlContent:
      case BuiltInToolNames.FileGlobSearch:
      case BuiltInToolNames.GetDate:
      case BuiltInToolNames.GetErrors:
      case BuiltInToolNames.GetTerminalOutput:
      case BuiltInToolNames.GitBranch:
      case BuiltInToolNames.GitCheckout:
      case BuiltInToolNames.GitCommit:
      case BuiltInToolNames.GitDiff:
      case BuiltInToolNames.GitLog:
      case BuiltInToolNames.GitPull:
      case BuiltInToolNames.GitPush:
      case BuiltInToolNames.GitShow:
      case BuiltInToolNames.GitStatus:
      case BuiltInToolNames.GrepFile:
      case BuiltInToolNames.GrepSearch:
      case BuiltInToolNames.LSTool:
      case BuiltInToolNames.MoveFile:
      case BuiltInToolNames.ReadCurrentlyOpenFile:
      case BuiltInToolNames.ReadFile:
      case BuiltInToolNames.ReadFileRange:
      case BuiltInToolNames.ReadFileTail:
      case BuiltInToolNames.ReadGrepFile:
      case BuiltInToolNames.ReadSkill:
      case BuiltInToolNames.RemoveFile:
      case BuiltInToolNames.RequestRule:
      case BuiltInToolNames.RunTerminalCommand:
      case BuiltInToolNames.SearchWeb:
      case BuiltInToolNames.SpawnSubagent:
      case BuiltInToolNames.WriteChecklist:
      default:
        throw new Error(
          `無効なクライアントツール名です: ${toolCall.function.name}`,
        );
    }
    return output;
  } catch (e) {
    return {
      respondImmediately: true,
      error:
        e instanceof ContinueError
          ? e
          : e instanceof Error
            ? new ContinueError(ContinueErrorReason.Unspecified, e.message)
            : new ContinueError(ContinueErrorReason.Unknown, String(e)),
      output: undefined,
    };
  }
}
