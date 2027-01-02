// File name: continueAssistantTurn.ts
// © 2026 Schwarzemona All rights reserved.
// New in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { createAsyncThunk } from "@reduxjs/toolkit";
import { selectSelectedChatModel } from "../slices/configSlice";
import type { ThunkApiType } from "../store";
import { streamNormalInput } from "./streamNormalInput";
import { streamThunkWrapper } from "./streamThunkWrapper";

/**
 * user ターンを追加せず、末尾の assistant メッセージを assistant prefill
 * (continuation) で続行させる。
 *
 * 続行中の delta は `streamUpdate` により既存の assistant メッセージへ
 * そのまま追記される(末尾 item と同一 role のため)。
 *
 * 継続対象は会話末尾のみ。履歴途中の assistant(次の item が user の場合も
 * ResponseActions が表示される)に対するクリックは false を返し、呼び出し側で
 * 従来の「続き」userInput へフォールバックさせる。
 *
 * @param index ボタンがクリックされた history item の index。
 * @returns 実際に続行を開始したら true。ガード条件不一致で何もしなければ false。
 */
export const continueAssistantTurn = createAsyncThunk<
  boolean,
  { index: number },
  ThunkApiType
>("chat/continueAssistantTurn", async ({ index }, { dispatch, getState }) => {
  const state = getState();
  const history = state.session.history;
  const lastItem = history.at(-1);

  if (
    state.session.isStreaming ||
    // クリックされた item が会話末尾であること(途中の assistant は続行対象にしない)
    index !== history.length - 1 ||
    lastItem?.message.role !== "assistant" ||
    (lastItem.toolCallStates?.length ?? 0) > 0
  ) {
    return false;
  }

  // Anthropic の assistant prefill は最終 assistant メッセージに thinking
  // ブロックを含められないため、reasoning 有効時は従来方式へフォールバックする。
  const selectedChatModel = selectSelectedChatModel(state);
  if (
    selectedChatModel?.provider === "anthropic" &&
    state.session.hasReasoningEnabled === true
  ) {
    return false;
  }

  await dispatch(
    streamThunkWrapper({
      runStream: async () => {
        await dispatch(streamNormalInput({ isContinuation: true }));
      },
      // continuation は user ターンではないためタイトル生成は行わない
      generateTitle: false,
    }),
  );
  return true;
});
