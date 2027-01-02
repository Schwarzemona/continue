// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import type { Tool, ToolCallState } from "core";
import type { ComponentType } from "react";
import { use, useMemo, useState } from "react";
import {
  ContextItemsPeekItem,
  openContextItem,
} from "../../../components/mainInput/belowMainInput/ContextItemsPeek";
import { IdeMessengerContext } from "../../../context/IdeMessenger";
import { ToolCallStatusMessage } from "./ToolCallStatusMessage";
import { ToolTruncateHistoryIcon } from "./ToolTruncateHistoryIcon";
import { toolCallStateToContextItems } from "./utils";

interface SimpleToolCallUIProps {
  toolCallState: ToolCallState;
  tool: Tool | undefined;
  icon?: ComponentType<React.SVGProps<SVGSVGElement>>;
  historyIndex: number;
}

export function SimpleToolCallUI({
  icon: Icon,
  toolCallState,
  tool,
  historyIndex,
}: SimpleToolCallUIProps) {
  const ideMessenger = use(IdeMessengerContext);
  const shownContextItems = useMemo(() => {
    const contextItems = toolCallStateToContextItems(toolCallState);
    return contextItems.filter((item) => item.hidden !== true);
  }, [toolCallState]);

  const [open, setOpen] = useState(false);

  const isToggleable = shownContextItems.length > 1;
  const isSingleItem = shownContextItems.length === 1;
  const shouldShowContent = isToggleable ? open : false;
  const isClickable = isToggleable || isSingleItem;

  function handleClick() {
    if (isToggleable) {
      setOpen((prev) => !prev);
    } else if (isSingleItem) {
      openContextItem(shownContextItems[0], ideMessenger);
    }
  }

  return (
    <div className="mt-1 flex flex-col pr-4">
      <div className="flex min-w-0 flex-row items-center justify-between gap-2">
        <div
          className={`text-description flex min-w-0 items-center gap-1.5 transition-all duration-200 ${
            isClickable ? "cursor-pointer hover:brightness-125" : ""
          }`}
          onClick={isClickable ? handleClick : undefined}
          data-testid="context-items-peek"
        >
          {Icon && <Icon className="h-4 w-4 shrink-0" />}
          <ToolCallStatusMessage tool={tool} toolCallState={toolCallState} />
          {isToggleable && (
            <ChevronRightIcon
              className={`h-4 w-4 shrink-0 transition-transform duration-200 ease-in-out ${
                shouldShowContent ? "rotate-90" : "rotate-0"
              }`}
            />
          )}
        </div>

        {(toolCallState.output?.length ?? 0) > 0 && (
          <ToolTruncateHistoryIcon historyIndex={historyIndex} />
        )}
      </div>

      {isToggleable && (
        <div
          className={`mt-2 overflow-y-auto transition-all duration-300 ease-in-out ${
            shouldShowContent ? "max-h-[50vh] opacity-100" : "max-h-0 opacity-0"
          }`}
        >
          {shownContextItems.length > 0 ? (
            shownContextItems.map((contextItem, idx) => (
              <ContextItemsPeekItem
                // 同一 tool call 生成の contextItem はすべて同じ id
                // （toolCallId）を共有して一意にならない。リストは toolCallState
                // ごとに静的なため index キーが安全（意図的）。
                // eslint-disable-next-line @eslint-react/no-array-index-key -- items share one toolCallId
                key={idx}
                contextItem={contextItem}
              />
            ))
          ) : (
            <div className="text-description pl-5 italic">
              ツール呼び出しの出力はありません
            </div>
          )}
        </div>
      )}
    </div>
  );
}
