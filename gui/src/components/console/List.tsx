// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { useEffect, useRef, useState } from "react";
import type { LLMLog } from "../../hooks/useLLMLog";
import ListItem from "./ListItem";

export interface ListProps {
  llmLog: LLMLog;
  onClickInteraction: (interactionId: string) => void;
}

export default function List({ llmLog, onClickInteraction }: ListProps) {
  const topRef = useRef<HTMLUListElement>(null);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);

  const lastSizeRef = useRef(0);

  useEffect(() => {
    if (llmLog.order.length !== lastSizeRef.current) {
      setSelectedId(llmLog.order[llmLog.order.length - 1]);
      onClickInteraction(llmLog.order[llmLog.order.length - 1]);

      lastSizeRef.current = llmLog.order.length;
      const lastChild = topRef.current?.lastChild;
      if (lastChild) {
        (lastChild as HTMLElement).scrollIntoView({
          behavior: "smooth",
          block: "end",
        });
      }
    }
  }, [llmLog.order, onClickInteraction]);

  return (
    <ul
      tabIndex={1}
      ref={topRef}
      className="group m-0 w-[150px] flex-none list-none overflow-auto border-0 border-r-2 border-solid border-(--vscode-panel-border) p-0"
    >
      {llmLog.order.map((id) => {
        const interaction = llmLog.interactions.get(id);
        if (!interaction) {
          return null;
        }
        return (
          <ListItem
            key={id}
            interactionId={id}
            interaction={interaction}
            onClickInteraction={(interactionId) => {
              topRef.current?.focus();
              setSelectedId(interactionId);
              onClickInteraction(interactionId);
            }}
            selected={id === selectedId}
          ></ListItem>
        );
      })}
    </ul>
  );
}
