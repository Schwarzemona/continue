// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { TrashIcon } from "@heroicons/react/24/outline";
import { ChevronDownIcon, ChevronUpIcon } from "@heroicons/react/24/solid";
import { ChatHistoryItem } from "core";
import { findLastIndex } from "core/util/findLast";
import { useState } from "react";
import { useAppSelector } from "../../redux/hooks";
import { useDeleteCompaction } from "../../util/compactConversation";
import HeaderButtonWithToolTip from "../gui/HeaderButtonWithToolTip";
import { GeneratingIndicator } from "../mainInput/Lump/LumpToolbar/GeneratingIndicator";
import StyledMarkdownPreview from "../StyledMarkdownPreview";

interface ConversationSummaryProps {
  item: ChatHistoryItem;
  index: number;
}

export default function ConversationSummary(props: ConversationSummaryProps) {
  const [open, setOpen] = useState(true);
  const isLoading = useAppSelector(
    (state) => state.session.compactionLoading[props.index] || false,
  );
  // cutoff はどの role も取り得るため、境界線は latest summary 自身が付随して描画する
  const isLatestSummary = useAppSelector(
    (state) =>
      findLastIndex(
        state.session.history,
        (item) => !!item.conversationSummary,
      ) === props.index,
  );
  const deleteCompaction = useDeleteCompaction();

  if (!props.item.conversationSummary && !isLoading) {
    return null;
  }

  // Loading state - much simpler
  if (isLoading) {
    return (
      <div className="mx-1.5 mt-2 mb-4">
        <div className="bg-vsc-input-background rounded-md shadow-sm">
          <div className="px-3 py-2">
            <GeneratingIndicator
              text="会話の要約を生成中"
              testId="compaction-loading"
            />
          </div>
        </div>
      </div>
    );
  }

  // Normal state with content
  return (
    <>
      {isLatestSummary && (
        <div className="mx-1.5 my-5">
          <div className="flex items-center">
            <div className="border-border flex-1 border-t border-solid"></div>
            <span className="text-description mx-3">以前の会話を圧縮</span>
            <div className="border-border flex-1 border-t border-solid"></div>
          </div>
        </div>
      )}
      <div className="mx-1.5 mt-2 mb-4">
        <div className="bg-vsc-input-background rounded-md shadow-sm">
          <div
            className="text-description flex cursor-pointer items-center gap-2 px-3 py-2 transition-colors duration-200 hover:brightness-105"
            onClick={() => setOpen(!open)}
          >
            {open ? (
              <ChevronUpIcon className="h-3 w-3" />
            ) : (
              <ChevronDownIcon className="h-3 w-3" />
            )}
            <span className="flex-1">会話の要約</span>
            <HeaderButtonWithToolTip
              text="要約を削除"
              onClick={(e) => {
                e.stopPropagation();
                deleteCompaction(props.index);
              }}
            >
              <TrashIcon className="text-description-muted h-3 w-3" />
            </HeaderButtonWithToolTip>
          </div>
          {open && (
            <>
              <div className="border-border border-0 border-t border-solid"></div>
              <div className="max-h-[400px] overflow-y-auto px-3 pt-2 pb-3">
                <StyledMarkdownPreview
                  isRenderingInStepContainer
                  source={props.item.conversationSummary}
                  itemIndex={props.index}
                  useParentBackgroundColor
                />
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
