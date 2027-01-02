// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { useState } from "react";
import useLLMLog, { type LLMLog } from "../../hooks/useLLMLog";
import Details from "./Details";
import List from "./List";
import TotalUsage from "./TotalUsage";

export default function Layout() {
  const llmLog: LLMLog = useLLMLog();

  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [showTotalUsage, setShowTotalUsage] = useState(false);

  const interaction =
    selectedId !== undefined && selectedId !== ""
      ? llmLog.interactions.get(selectedId)
      : undefined;

  return llmLog.loading ? (
    <div>読み込み中……</div>
  ) : (
    <div className="flex h-full w-full">
      <div className="flex h-full w-full flex-col">
        {/* <div className="shrink-0 border-b border-(--vscode-panel-border) p-3">
          <button
            onClick={() => setShowTotalUsage(true)}
            className="float-right cursor-pointer border-none bg-transparent  text-(--vscode-textLink-foreground) underline hover:text-(--vscode-textLink-activeForeground)"
          >
            View Total Usage Summary
          </button>
        </div> */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <List
            llmLog={llmLog}
            onClickInteraction={(interactionId) => {
              setSelectedId(interactionId);
            }}
          ></List>
          {interaction !== undefined && (
            <Details key="{selectedId}" interaction={interaction}></Details>
          )}
        </div>
      </div>

      {/* Full-screen popover for TotalUsage */}
      {showTotalUsage && (
        <div className="bg-opacity-50 fixed inset-0 z-50 flex items-center justify-center bg-black">
          <div className="relative h-full w-full max-w-6xl overflow-hidden bg-(--vscode-panel-background) shadow-2xl">
            {/* Close button */}
            <button
              onClick={() => {
                setShowTotalUsage(false);
              }}
              className="absolute top-4 right-4 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-(--vscode-button-background) text-(--vscode-button-foreground) transition-colors hover:bg-(--vscode-button-hoverBackground)"
            >
              ×
            </button>

            {/* Content container with scroll */}
            <div className="h-full overflow-y-auto p-6">
              <TotalUsage llmLog={llmLog} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
