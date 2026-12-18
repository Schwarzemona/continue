// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { createAsyncThunk } from "@reduxjs/toolkit";

import StreamErrorDialog from "../../pages/gui/StreamError";
import { analyzeError } from "../../util/errorAnalysis";
import { selectSelectedChatModel } from "../slices/configSlice";
import { setDialogMessage, setShowDialog } from "../slices/uiSlice";
import type { ThunkApiType } from "../store";
import { cancelStream } from "./cancelStream";
import { saveCurrentSession } from "./session";

const OVERLOADED_RETRIES = 3;
const OVERLOADED_DELAY_MS = 2000;

function isOverloadedErrorMessage(message?: string): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return lower.includes("overloaded") || lower.includes("529");
}

export const streamThunkWrapper = createAsyncThunk<
  void,
  { runStream: () => Promise<void>; generateTitle?: boolean },
  ThunkApiType
>(
  "chat/streamWrapper",
  async ({ runStream, generateTitle = true }, { dispatch, getState }) => {
    for (let attempt = 0; attempt <= OVERLOADED_RETRIES; attempt++) {
      try {
        await runStream();
        const state = getState();
        // generateTitle はツールループの途中(streamResponseAfterToolCall)では
        // false とする。assistant の最終回答が揃っていない段階でタイトルを
        // 生成すると不完全な会話で誤ったタイトルが確定してしまうため、
        // ユーザーターン全体の完了時(streamResponseThunk 等)のみ生成させる。
        if (!state.session.isInEdit) {
          await dispatch(
            saveCurrentSession({
              openNewSession: false,
              generateTitle,
            }),
          );
        }
        return;
      } catch (e) {
        // Get the selected model from the state for error analysis
        const state = getState();
        const selectedModel = selectSelectedChatModel(state);
        const { message } = analyzeError(e, selectedModel);

        const shouldRetry =
          isOverloadedErrorMessage(message) && attempt < OVERLOADED_RETRIES;

        if (shouldRetry) {
          await dispatch(cancelStream());
          const delayMs = OVERLOADED_DELAY_MS * 2 ** attempt;
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          await dispatch(cancelStream());
        } else {
          await dispatch(cancelStream());
          dispatch(setDialogMessage(<StreamErrorDialog error={e} />));
          dispatch(setShowDialog(true));

          return;
        }
      }
    }
  },
);
