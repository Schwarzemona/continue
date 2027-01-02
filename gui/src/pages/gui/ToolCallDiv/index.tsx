// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { ArrowRightIcon } from "@heroicons/react/24/outline";
import type { Tool, ToolCallState } from "core";
import { BuiltInToolNames } from "core/tools/builtIn";
import { memo, useState } from "react";
import { useAppSelector } from "../../../redux/hooks";
import type { RootState } from "../../../redux/store";
import FunctionSpecificToolCallDiv from "./FunctionSpecificToolCallDiv";
import { GroupedToolCallHeader } from "./GroupedToolCallHeader";
import { McpAppRenderer } from "./MCPAppRenderer";
import { SimpleToolCallUI } from "./SimpleToolCallUI";
import { ToolCallDisplay } from "./ToolCallDisplay";
import { getIconByName, getStatusIcon } from "./utils";

interface ToolCallDivProps {
  toolCallStates: ToolCallState[];
  historyIndex: number;
}

// 外側の const 束縛を shadow しないため、Inner と命名する。
export const ToolCallDiv = memo(
  ({ toolCallStates, historyIndex }: ToolCallDivProps) => {
    const [open, setOpen] = useState(false);
    // core の BrowserSerializedContinueConfig.tools は Omit の引数が
    // 3つあり型解決に失敗して any[] になるため、Tool[] として扱う
    const availableTools = useAppSelector(
      (state: RootState): Tool[] =>
        state.config.config.tools as unknown as Tool[],
    );

    if (toolCallStates.length === 0) return null;

    // 複数コールなら生成中からグループ化する。
    // 生成完了境界で切り替えると、ユーザーが見守る実行開始の瞬間に
    // 枠線・ヘッダー・インデントが出現し再描写(揺れ)になる
    const shouldShowGroupedUI = toolCallStates.length > 1;
    const activeCalls = toolCallStates.filter(
      (call) => call.status !== "canceled",
    );
    const pendingCalls = toolCallStates.filter(
      (call) => call.status !== "done",
    );

    const renderToolCall = (toolCallState: ToolCallState) => {
      // 外側の `tool`（find の結果）を shadow しないため、candidate と呼ぶ。
      const tool = availableTools.find(
        (candidate) =>
          toolCallState.toolCall.function.name === candidate.function.name,
      );
      // 組み込みツール名との比較に使うため、LLM 応答由来のツール名 (string) を enum へ絞る。
      const functionName = toolCallState.toolCall.function
        .name as BuiltInToolNames;
      const toolCallIcon = tool?.toolCallIcon;
      const icon =
        functionName.length > 0 &&
        toolCallIcon !== undefined &&
        toolCallIcon !== ""
          ? getIconByName(toolCallIcon)
          : undefined;

      if (toolCallState.mcpUiState) {
        return (
          <ToolCallDisplay
            icon={getStatusIcon(toolCallState.status)}
            tool={tool}
            toolCallState={toolCallState}
            historyIndex={historyIndex}
          >
            <McpAppRenderer toolCallState={toolCallState} />
          </ToolCallDisplay>
        );
      }

      if (icon) {
        return (
          <SimpleToolCallUI
            tool={tool}
            toolCallState={toolCallState}
            icon={toolCallState.status === "generated" ? ArrowRightIcon : icon}
            historyIndex={historyIndex}
          />
        );
      }

      // Trying this out while it's an experimental feature
      // Obviously missing the truncate and args buttons
      // All the info from args is displayed here
      // But we'd need a nicer place to put the truncate button and the X icon when tool call fails
      if (
        functionName === BuiltInToolNames.SingleFindAndReplace ||
        functionName === BuiltInToolNames.MultiEdit ||
        functionName === BuiltInToolNames.RunTerminalCommand
      ) {
        return (
          <div className="flex flex-col pr-1">
            <FunctionSpecificToolCallDiv
              toolCallState={toolCallState}
              historyIndex={historyIndex}
            />
          </div>
        );
      }

      return (
        <ToolCallDisplay
          icon={getStatusIcon(toolCallState.status)}
          tool={tool}
          toolCallState={toolCallState}
          historyIndex={historyIndex}
        >
          <FunctionSpecificToolCallDiv
            toolCallState={toolCallState}
            historyIndex={historyIndex}
          />
        </ToolCallDisplay>
      );
    };

    if (shouldShowGroupedUI) {
      return (
        <div className="py-1 pr-1 pl-(--chat-indent)">
          <GroupedToolCallHeader
            toolCallStates={toolCallStates}
            activeCalls={pendingCalls.length > 0 ? pendingCalls : activeCalls}
            open={open}
            onToggle={() => {
              setOpen(!open);
            }}
          />
          <div
            className={`overflow-y-auto transition-all duration-300 ease-in-out ${
              open ? "max-h-[50vh] opacity-100" : "max-h-0 opacity-0"
            }`}
          >
            {toolCallStates.map((toolCallState) => (
              <div className="pr-1 pl-3" key={toolCallState.toolCallId}>
                {renderToolCall(toolCallState)}
              </div>
            ))}
          </div>
        </div>
      );
    }

    return toolCallStates.map((toolCallState) => (
      <div className="pr-1 pl-(--chat-indent)" key={toolCallState.toolCallId}>
        {renderToolCall(toolCallState)}
      </div>
    ));
  },
);
