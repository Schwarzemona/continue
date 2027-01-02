// File name: historyItemSize.ts
// © 2026 Schwarzemona All rights reserved.
import type { ChatHistoryItemWithMessageId } from "../../redux/slices/sessionSlice";

/**
 * 履歴アイテム1件の見積もり高さ(px)をロール別に返す。
 * 一律見積もりによる幽霊高さはスクロール位置の往復(揺れ)の原因になるため、
 * 何も描画しないアイテムは0として扱う。
 */
export function estimateHistoryItemSize(
  item: ChatHistoryItemWithMessageId | undefined,
): number {
  if (!item) return 150;
  if (item.conversationSummary !== undefined && item.conversationSummary !== "")
    return 150;
  switch (item.message.role) {
    case "tool":
      // tool 内容は親 assistant の ToolCallDiv が描画するため高さは0
      return 0;
    case "assistant":
      return item.message.content.length > 0 ||
        (item.toolCallStates?.length ?? 0) > 0
        ? 150
        : 0;
    case "thinking":
      return item.message.content.length > 0 ||
        (item.message.redactedThinking !== undefined &&
          item.message.redactedThinking !== "")
        ? 150
        : 0;
    case "system":
    case "user":
    default:
      return 150;
  }
}
