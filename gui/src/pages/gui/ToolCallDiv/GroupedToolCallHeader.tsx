// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { ChevronRightIcon, FolderIcon } from "@heroicons/react/24/outline";
import type { ToolCallState } from "core";
import { getGroupActionVerb } from "./utils";

interface GroupedToolCallHeaderProps {
  toolCallStates: ToolCallState[];
  activeCalls: ToolCallState[];
  open: boolean;
  onToggle: () => void;
}

export function GroupedToolCallHeader({
  toolCallStates,
  activeCalls,
  open,
  onToggle,
}: GroupedToolCallHeaderProps) {
  // ヘッダーは本文テキスト＋開閉アイコン分の幅に収める（クリック領域も同じ）
  return (
    <div
      className="inline-flex w-fit cursor-pointer items-center gap-1.5 transition-all duration-200 hover:brightness-125"
      data-testid="performing-actions"
      onClick={onToggle}
    >
      <FolderIcon className="text-description h-4 w-4 shrink-0" />
      {activeCalls.length}
      {"つの行動が"}
      {getGroupActionVerb(toolCallStates)}
      <ChevronRightIcon
        className={`text-description h-4 w-4 shrink-0 transition-transform duration-200 ease-in-out ${
          open ? "rotate-90" : "rotate-0"
        }`}
      />
    </div>
  );
}
