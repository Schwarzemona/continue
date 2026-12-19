// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
// src/components/ThinkingBlockPeek.tsx
import { ChevronRightIcon, CloudIcon } from "@heroicons/react/24/outline";
import type { ChatHistoryItem } from "core";
import { useEffect, useState } from "react";
import styled from "styled-components";

import { getFontSize } from "../../../util";
import StyledMarkdownPreview from "../../StyledMarkdownPreview";
import { ThinkingSpinner } from "../../ThinkingSpinner";
import { Button } from "../../ui/Button";

const MarkdownWrapper = styled.div`
  & > div > *:first-child {
    margin-top: 0 !important;
  }
`;

interface ThinkingBlockPeekProps {
  content: string;
  redactedThinking?: string;
  index: number;
  prevItem: ChatHistoryItem | null;
  inProgress?: boolean;
  signature?: string;
  tokens?: number;
}

function ThinkingBlockPeek({
  content,
  redactedThinking,
  index,
  prevItem,
  inProgress,
  tokens,
}: ThinkingBlockPeekProps) {
  const [open, setOpen] = useState(false);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [elapsedTime, setElapsedTime] = useState<string>("");

  const duplicateRedactedThinkingBlock =
    prevItem?.message.role === "thinking" &&
    redactedThinking &&
    prevItem.message.redactedThinking;

  useEffect(() => {
    if (inProgress) {
      setStartTime(Date.now());
      setElapsedTime("");
    } else if (startTime) {
      const endTime = Date.now();
      const diff = endTime - startTime;
      const diffString = `${(diff / 1000).toFixed(1)}秒`;
      setElapsedTime(diffString);
    }
  }, [inProgress]);

  return duplicateRedactedThinkingBlock ? null : (
    <div
      className="pr-3 pl-(--chat-indent)"
      style={{ fontSize: getFontSize() - 2 }}
    >
      <Button
        variant="ghost"
        className="my-1 flex items-center gap-1.5 py-0 pl-0 hover:enabled:bg-transparent"
        data-testid="thinking-block-peek"
        aria-expanded={open}
        aria-controls={`thinking-block-content-${index}`}
        onClick={() => {
          setOpen(!open);
        }}
      >
        {inProgress ? (
          <ThinkingSpinner />
        ) : (
          <CloudIcon className="h-[1em] w-[1em] shrink-0" />
        )}
        <span>
          {inProgress
            ? redactedThinking
              ? "検閲された推論中"
              : "推論中"
            : redactedThinking
              ? "検閲された推論"
              : "推論" +
                (elapsedTime ? `${elapsedTime}` : "") +
                (tokens ? `(${tokens}トークン)` : "")}
        </span>
        <ChevronRightIcon
          className={`h-3 w-3 transition-transform duration-200 ease-in-out ${
            open ? "rotate-90" : "rotate-0"
          }`}
        />
      </Button>
      <div
        id={`thinking-block-content-${index}`}
        className={`overflow-y-auto transition-all duration-300 ease-in-out ${
          open ? "max-h-[50vh] opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        {redactedThinking ? (
          <div className="text-description pl-5 italic">
            安全上の理由により、思考内容は検閲されています。
          </div>
        ) : (
          <MarkdownWrapper>
            <StyledMarkdownPreview
              isRenderingInStepContainer
              source={content}
              itemIndex={index}
            />
          </MarkdownWrapper>
        )}
      </div>
    </div>
  );
}

export default ThinkingBlockPeek;
