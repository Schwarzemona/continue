// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ToolCallState } from "core";
import { BuiltInToolNames } from "core/tools/builtIn";
import type { EditOperation } from "core/tools/definitions/multiEdit";
import { AskQuestion } from "./AskQuestion";
import { ChecklistDisplay } from "./ChecklistDisplay";
import { CreateFile } from "./CreateFile";
import { EditFile } from "./EditFile";
import { FindAndReplaceDisplay } from "./FindAndReplace";
import { RunTerminalCommand } from "./RunTerminalCommand";

// ツール種別ごとの表示分岐と、専用表示を持たないツールの網羅列挙を
// 一箇所に並べており complexity は閾値を大きく超える。
// 分割は別作業とし、閾値超過を明示して許容する。
// eslint-disable-next-line complexity
function FunctionSpecificToolCallDiv({
  toolCallState,
  historyIndex,
}: {
  toolCallState: ToolCallState;
  historyIndex: number;
}) {
  const args = toolCallState.parsedArgs;
  const processedArgs = toolCallState.processedArgs;
  const toolCall = toolCallState.toolCall;

  // `function.name` は LLM 応答由来の文字列。case は組み込みツール名の enum で
  // 列挙しているため、比較を enum 同士へ絞る。想定外の名前は default で null を返す。
  switch (toolCall.function?.name as BuiltInToolNames) {
    case BuiltInToolNames.CreateNewFile:
      return (
        <CreateFile
          relativeFilepath={args?.filepath ?? ""}
          fileContents={args?.contents ?? ""}
          historyIndex={historyIndex}
        />
      );
    case BuiltInToolNames.EditExistingFile:
      return (
        <EditFile
          relativeFilePath={processedArgs?.filepath ?? args?.filepath ?? ""}
          changes={processedArgs?.changes ?? args?.changes ?? ""}
          toolCallId={toolCall.id}
          historyIndex={historyIndex}
        />
      );
    case BuiltInToolNames.SingleFindAndReplace: {
      const edits: EditOperation[] = [
        {
          old_string: processedArgs?.old_string ?? args?.old_string ?? "",
          new_string: processedArgs?.new_string ?? args?.new_string ?? "",
          replace_all: processedArgs?.replace_all ?? args?.replace_all,
        },
      ];
      return (
        <FindAndReplaceDisplay
          editingFileContents={processedArgs?.editingFileContents}
          fileUri={processedArgs?.fileUri ?? ""}
          newFileContents={processedArgs?.newFileContents}
          relativeFilePath={processedArgs?.filepath ?? args?.filepath ?? ""}
          edits={edits}
          toolCallId={toolCall.id}
          historyIndex={historyIndex}
        />
      );
    }
    case BuiltInToolNames.MultiEdit:
      return (
        <FindAndReplaceDisplay
          editingFileContents={processedArgs?.editingFileContents}
          relativeFilePath={processedArgs?.filepath ?? args?.filepath ?? ""}
          fileUri={processedArgs?.fileUri ?? ""}
          newFileContents={processedArgs?.newFileContents}
          edits={processedArgs?.edits ?? args?.edits ?? []}
          toolCallId={toolCall.id}
          historyIndex={historyIndex}
        />
      );
    case BuiltInToolNames.RunTerminalCommand:
      return (
        <RunTerminalCommand
          command={args?.command ?? ""}
          toolCallState={toolCallState}
          toolCallId={toolCall.id}
        />
      );
    case BuiltInToolNames.AskQuestion:
      return <AskQuestion toolCallState={toolCallState} />;
    case BuiltInToolNames.WriteChecklist:
      return <ChecklistDisplay checklist={args?.checklist ?? ""} />;
    // 専用の表示を持たないツールは汎用表示に任せる
    case BuiltInToolNames.CodebaseTool:
    case BuiltInToolNames.CountLines:
    case BuiltInToolNames.CreateDir:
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
    case BuiltInToolNames.SearchWeb:
    case BuiltInToolNames.SpawnSubagent:
    default:
      return null;
  }
}

export default FunctionSpecificToolCallDiv;
