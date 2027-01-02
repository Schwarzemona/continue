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

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function stringField(
  record: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = record[key];
  return typeof value === "string" ? value : undefined;
}

function booleanField(
  record: Record<string, unknown>,
  key: string,
): boolean | undefined {
  const value = record[key];
  return typeof value === "boolean" ? value : undefined;
}

function editsField(
  record: Record<string, unknown>,
): EditOperation[] | undefined {
  const value = record.edits;
  if (!Array.isArray(value)) {
    return undefined;
  }
  return value.flatMap((entry: unknown): EditOperation[] => {
    const edit = asRecord(entry);
    const oldString = stringField(edit, "old_string");
    const newString = stringField(edit, "new_string");
    if (oldString === undefined || newString === undefined) {
      return [];
    }
    return [
      {
        old_string: oldString,
        new_string: newString,
        replace_all: booleanField(edit, "replace_all"),
      },
    ];
  });
}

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
  // parsedArgs / processedArgs は LLM 応答由来で any を含むため、
  // unknown として受けて文字列フィールドだけを取り出す
  const args = asRecord(toolCallState.parsedArgs);
  const processedArgs = asRecord(toolCallState.processedArgs);
  const toolCall = toolCallState.toolCall;
  const filepath =
    stringField(processedArgs, "filepath") ??
    stringField(args, "filepath") ??
    "";

  // `function.name` は LLM 応答由来の文字列。case は組み込みツール名の enum で
  // 列挙しているため、比較を enum 同士へ絞る。想定外の名前は default で null を返す。
  switch (toolCall.function.name as BuiltInToolNames) {
    case BuiltInToolNames.CreateNewFile:
      return (
        <CreateFile
          relativeFilepath={stringField(args, "filepath") ?? ""}
          fileContents={stringField(args, "contents") ?? ""}
          historyIndex={historyIndex}
        />
      );
    case BuiltInToolNames.EditExistingFile:
      return (
        <EditFile
          relativeFilePath={filepath}
          changes={
            stringField(processedArgs, "changes") ??
            stringField(args, "changes") ??
            ""
          }
          toolCallId={toolCall.id}
          historyIndex={historyIndex}
        />
      );
    case BuiltInToolNames.SingleFindAndReplace: {
      const edits: EditOperation[] = [
        {
          old_string:
            stringField(processedArgs, "old_string") ??
            stringField(args, "old_string") ??
            "",
          new_string:
            stringField(processedArgs, "new_string") ??
            stringField(args, "new_string") ??
            "",
          replace_all:
            booleanField(processedArgs, "replace_all") ??
            booleanField(args, "replace_all"),
        },
      ];
      return (
        <FindAndReplaceDisplay
          editingFileContents={stringField(
            processedArgs,
            "editingFileContents",
          )}
          fileUri={stringField(processedArgs, "fileUri") ?? ""}
          newFileContents={stringField(processedArgs, "newFileContents")}
          relativeFilePath={filepath}
          edits={edits}
          toolCallId={toolCall.id}
          historyIndex={historyIndex}
        />
      );
    }
    case BuiltInToolNames.MultiEdit:
      return (
        <FindAndReplaceDisplay
          editingFileContents={stringField(
            processedArgs,
            "editingFileContents",
          )}
          relativeFilePath={filepath}
          fileUri={stringField(processedArgs, "fileUri") ?? ""}
          newFileContents={stringField(processedArgs, "newFileContents")}
          edits={editsField(processedArgs) ?? editsField(args) ?? []}
          toolCallId={toolCall.id}
          historyIndex={historyIndex}
        />
      );
    case BuiltInToolNames.RunTerminalCommand:
      return (
        <RunTerminalCommand
          command={stringField(args, "command") ?? ""}
          toolCallState={toolCallState}
          toolCallId={toolCall.id}
        />
      );
    case BuiltInToolNames.AskQuestion:
      return <AskQuestion toolCallState={toolCallState} />;
    case BuiltInToolNames.WriteChecklist:
      return (
        <ChecklistDisplay checklist={stringField(args, "checklist") ?? ""} />
      );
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
