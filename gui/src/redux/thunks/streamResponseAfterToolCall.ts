// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { createAsyncThunk, unwrapResult } from "@reduxjs/toolkit";
import type { ChatMessage } from "core";
import { renderContextItems } from "core/util/messageContent";
import { selectCurrentToolCalls } from "../selectors/selectToolCalls";
import type { ChatHistoryItemWithMessageId } from "../slices/sessionSlice";
import {
  resetNextCodeBlockToApplyIndex,
  streamUpdate,
} from "../slices/sessionSlice";
import type { ThunkApiType } from "../store";
import { streamNormalInput } from "./streamNormalInput";
import { streamThunkWrapper } from "./streamThunkWrapper";

/**
 * Determines if we should continue streaming based on tool call completion status.
 */
function areAllToolsDoneStreaming(
  assistantMessage: ChatHistoryItemWithMessageId,
  continueAfterToolRejection: boolean | undefined,
): boolean {
  // This might occur because of race conditions, if so, the tools are completed
  if (!assistantMessage.toolCallStates) {
    return true;
  }

  // Only continue if all tool calls are complete
  const completedToolCalls = assistantMessage.toolCallStates.filter(
    (tc) =>
      tc.status === "done" ||
      tc.status === "errored" ||
      (continueAfterToolRejection === true && tc.status === "canceled"),
  );

  return completedToolCalls.length === assistantMessage.toolCallStates.length;
}

export const streamResponseAfterToolCall = createAsyncThunk<
  void,
  { toolCallId: string; depth?: number },
  ThunkApiType
>(
  "chat/streamAfterToolCall",
  async ({ toolCallId, depth = 0 }, { dispatch, getState }) => {
    await dispatch(
      streamThunkWrapper({
        // ツール応答後の継続も、runStream が返った時点では assistant の最終回答が
        // 揃ったとは限らない(他の tool call の実行中、あるいは次のツール呼び出しで
        // ループ継続中)。generateTitle は true のままにし、streamThunkWrapper 側の
        // 「未完了 tool call なら生成しない」判定でターン完了時だけ生成させる。
        // ここで false にすると、client 系編集ツールでターンが終わる会話のタイトルが
        // 永久に生成されない(外側の保存は apply 待機で既に保留されているため)。
        generateTitle: true,
        runStream: async () => {
          const state = getState();
          const currentToolCalls = selectCurrentToolCalls(state);
          const toolCallState = currentToolCalls.find(
            (tc) => tc.toolCallId === toolCallId,
          );

          if (!toolCallState) {
            return; // in cases where edit tool is cancelled mid apply, this will be triggered
          }

          const toolOutput = toolCallState.output ?? [];

          dispatch(resetNextCodeBlockToApplyIndex());

          // Create and dispatch the tool message
          const newMessage: ChatMessage = {
            role: "tool",
            content: renderContextItems(toolOutput),
            toolCallId,
          };
          dispatch(streamUpdate([newMessage]));

          // Check if we should continue streaming based on tool call completion
          const history = getState().session.history;
          const assistantMessage = history.findLast(
            (item) =>
              item.message.role === "assistant" &&
              (item.toolCallStates?.some(
                (tc) => tc.toolCallId === toolCallId,
              ) ??
                false),
          );

          if (
            assistantMessage &&
            areAllToolsDoneStreaming(
              assistantMessage,
              state.config.config.ui?.continueAfterToolRejection,
            )
          ) {
            unwrapResult(
              await dispatch(streamNormalInput({ depth: depth + 1 })),
            );
          }
        },
      }),
    );
  },
);
