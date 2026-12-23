// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
// src/components/ThinkingBlockPeek.tsx
import { ChevronRightIcon, CloudIcon } from "@heroicons/react/24/outline";
import type { ChatHistoryItem } from "core";
import { useEffect, useRef, useState } from "react";
import styled from "styled-components";

import { useThrottledValue } from "../../../hooks/useThrottledValue";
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

/*
 * ストリーミング中の Markdown 再パース頻度の上限制限。
 * 推論テキストは毎トークン追記されるため、source をそのまま渡すと
 * react-markdown パイプラインが累積全文に対して毎トークン再実行され O(n^2)。
 * Markdown 描画自体は維持したまま、解析だけを約7Hzへ間引く。
 */
const THINKING_STREAM_THROTTLE_MS = 150;

function ThinkingBlockPeek({
  content,
  redactedThinking,
  index,
  prevItem,
  inProgress,
  tokens,
}: ThinkingBlockPeekProps) {
  const [open, setOpen] = useState(false);
  // startTime は effect 内でのみ読み書きされるため state ではなく ref で保持する。
  // state だと exhaustive-deps が startTime を deps に要求し、
  // setStartTime → effect 再実行 の無限ループになる。
  const startTimeRef = useRef<number | null>(null);
  const [elapsedTime, setElapsedTime] = useState<string>("");

  // 開いている場合のみ Markdown をマウントするため、閉じている間は解析コストゼロ。
  // 開いている間のストリーミングは throttledContent で解析頻度を抑える。
  const throttledContent = useThrottledValue(
    content,
    inProgress === true,
    THINKING_STREAM_THROTTLE_MS,
  );

  const duplicateRedactedThinkingBlock =
    prevItem?.message.role === "thinking" &&
    redactedThinking &&
    prevItem.message.redactedThinking;

  useEffect(() => {
    if (inProgress) {
      startTimeRef.current = Date.now();
      setElapsedTime("");
    } else if (startTimeRef.current) {
      const endTime = Date.now();
      const diff = endTime - startTimeRef.current;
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
      {/* 閉じている間は中身をマウントしない: 非表示でも全推論テキストの
          Markdown 解析・React 差分計算が毎トークン発生するのを防ぐ */}
      {open && (
        <div
          id={`thinking-block-content-${index}`}
          className="thin-scrollbar max-h-[50vh] overflow-y-auto"
        >
          {redactedThinking ? (
            <div className="text-description pl-5 italic">
              安全上の理由により、思考内容は検閲されています。
            </div>
          ) : (
            <MarkdownWrapper>
              <StyledMarkdownPreview
                isRenderingInStepContainer
                source={throttledContent}
                itemIndex={index}
              />
            </MarkdownWrapper>
          )}
        </div>
      )}
    </div>
  );
}

export default ThinkingBlockPeek;
