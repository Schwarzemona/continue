// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import {
  ArrowsPointingInIcon,
  BarsArrowDownIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import type { ChatHistoryItem } from "core";
import { renderChatMessage } from "core/util/messageContent";
import { useAppSelector } from "../../redux/hooks";
import { useCompactConversation } from "../../util/compactConversation";
import { CopyIconButton } from "../gui/CopyIconButton";
import HeaderButtonWithToolTip from "../gui/HeaderButtonWithToolTip";

export interface ResponseActionsProps {
  isTruncated: boolean;
  onContinueGeneration: () => void;
  index: number;
  onDelete: () => void;
  item: ChatHistoryItem;
  isLast: boolean;
}

export default function ResponseActions({
  onContinueGeneration,
  index,
  item,
  isTruncated,
  onDelete,
  isLast,
}: ResponseActionsProps) {
  const contextPercentage = useAppSelector(
    (state) => state.session.contextPercentage,
  );
  const isPruned = useAppSelector((state) => state.session.isPruned);

  const percent = Math.round((contextPercentage ?? 0) * 100);
  const buttonColorClass =
    isLast && (isPruned || percent > 80)
      ? "text-warning"
      : "text-description-muted";

  const showLabel = isLast && (isPruned || percent >= 60);

  const compactConversation = useCompactConversation();

  return (
    <div className="text-description-muted mx-2 flex cursor-default items-center justify-end space-x-1 bg-transparent pb-0">
      <HeaderButtonWithToolTip
        testId={`compact-button-${index}`}
        text={showLabel ? "会話を要約してコンテキスト量を削減" : "会話を圧縮"}
        tabIndex={-1}
        onClick={() => {
          void compactConversation(index);
        }}
      >
        <div className="flex items-center space-x-1">
          <ArrowsPointingInIcon
            className={`h-3.5 w-3.5 ${buttonColorClass || "text-description-muted"}`}
          />
          {showLabel && (
            <span
              className={` ${buttonColorClass || "text-description-muted"}`}
            >
              会話を圧縮
            </span>
          )}
        </div>
      </HeaderButtonWithToolTip>

      {/* 末尾ターンでは isTruncated のヒューリスティックに関係なく常時表示する。
          モデルが句読点境界などで意図せず停止した場合にも使えるようにするため。
          末尾でないターンは従来どおり truncation 判定時のみ(continuation は
          会話末尾でしか成立せず、フォールバックの「続き」送信は末尾に行われるため)。 */}
      {(isTruncated || isLast) && (
        <HeaderButtonWithToolTip
          tabIndex={-1}
          testId={`continue-generation-button-${index}`}
          text="生成を続行させる"
          onClick={onContinueGeneration}
        >
          <BarsArrowDownIcon className="text-description-muted h-3.5 w-3.5" />
        </HeaderButtonWithToolTip>
      )}

      <HeaderButtonWithToolTip
        testId={`delete-button-${index}`}
        text="削除"
        tabIndex={-1}
        onClick={onDelete}
      >
        <TrashIcon className="text-description-muted h-3.5 w-3.5" />
      </HeaderButtonWithToolTip>

      <CopyIconButton
        tabIndex={-1}
        text={renderChatMessage(item.message)}
        clipboardIconClassName="h-3.5 w-3.5 text-description-muted"
        checkIconClassName="h-3.5 w-3.5 text-success"
      />
    </div>
  );
}
