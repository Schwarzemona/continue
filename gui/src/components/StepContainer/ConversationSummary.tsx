// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { ChevronRightIcon, TrashIcon } from "@heroicons/react/24/outline";
import type { ChatHistoryItem } from "core";
import { useState } from "react";
import { useAppSelector } from "../../redux/hooks";
import { useDeleteCompaction } from "../../util/compactConversation";
import { CopyIconButton } from "../gui/CopyIconButton";
import HeaderButtonWithToolTip from "../gui/HeaderButtonWithToolTip";
import { GeneratingIndicator } from "../mainInput/Lump/LumpToolbar/GeneratingIndicator";
import StyledMarkdownPreview from "../StyledMarkdownPreview";

interface ConversationSummaryProps {
  item: ChatHistoryItem;
  index: number;
  /** 最新の圧縮サマリーが存在する history の index(無ければ -1) */
  latestSummaryIndex: number;
}

export default function ConversationSummary(props: ConversationSummaryProps) {
  const [open, setOpen] = useState(true);
  const isLoading = useAppSelector(
    (state) => state.session.compactionLoading[props.index] || false,
  );
  // cutoff はどの role も取り得るため、境界線は latest summary 自身が付随して描画する。
  // 呼出側が算出した latestSummaryIndex を渡すことで、history 全体購読(O(n)/instance)を避ける
  const isLatestSummary = props.latestSummaryIndex === props.index;
  const deleteCompaction = useDeleteCompaction();

  if (
    (props.item.conversationSummary === undefined ||
      props.item.conversationSummary === "") &&
    !isLoading
  ) {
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
            onClick={() => {
              setOpen(!open);
            }}
          >
            <ChevronRightIcon
              className={`h-3 w-3 transition-transform duration-200 ease-in-out ${
                open ? "rotate-90" : "rotate-0"
              }`}
            />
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
            <div
              onClick={(e) => {
                e.stopPropagation();
              }}
            >
              <CopyIconButton
                text={props.item.conversationSummary ?? ""}
                clipboardIconClassName="text-description-muted h-3 w-3"
                checkIconClassName="text-green-400 h-3 w-3"
              />
            </div>
          </div>
          {open && (
            <>
              <div className="border-border border-0 border-t border-solid"></div>
              <div className="max-h-[50vh] overflow-y-auto px-3 pt-2 pb-3">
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
