// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ToolPolicy } from "@continuedev/terminal-security";
import { createSelector } from "@reduxjs/toolkit";
import type { ApplyState, ToolCallState, ToolStatus } from "core";
import type { ToolPolicies } from "../slices/uiSlice";
import { DEFAULT_TOOL_SETTING } from "../slices/uiSlice";
import type { RootState } from "../store";
import {
  findAllCurToolCalls,
  findAllCurToolCallsByStatus,
  findToolCallById,
  hasCurrentToolCalls,
} from "../util";

/**
 * ツール呼び出しの有効なポリシーを静的に解決する。
 * selectActiveTools と同じ優先順位(user設定 > ツールの defaultToolPolicy > 既定値)を
 * 非同期の動的評価なしで再現するため、自動承認の判定箇所(適用完了時の
 * auto-accept やツールバーの表示判定)で共通利用できる。
 */
export function resolveStaticToolPolicy(
  toolSettings: ToolPolicies,
  toolCallState: ToolCallState,
): ToolPolicy {
  const toolName = toolCallState.toolCall.function.name;
  const userPolicy = Object.hasOwn(toolSettings, toolName)
    ? toolSettings[toolName]
    : undefined;
  return (
    userPolicy ?? toolCallState.tool?.defaultToolPolicy ?? DEFAULT_TOOL_SETTING
  );
}

// Primary selectors for tool calls
export const selectCurrentToolCalls = createSelector(
  (store: RootState) => store.session.history,
  (history) => findAllCurToolCalls(history),
);

export const selectHasCurrentToolCalls = createSelector(
  (store: RootState) => store.session.history,
  (history) => hasCurrentToolCalls(history),
);

export const selectToolCallsByStatus = createSelector(
  [
    (store: RootState) => store.session.history,
    (_store: RootState, status: ToolStatus) => status,
  ],
  (history, status) => findAllCurToolCallsByStatus(history, status),
);

export const selectFirstPendingToolCall = createSelector(
  (store: RootState) => store.session.history,
  (history) => {
    const pendingToolCalls = findAllCurToolCallsByStatus(history, "generated");
    const first: ToolCallState | undefined = pendingToolCalls[0];
    return first;
  },
);

// ID-based selectors for specific tool calls
export const selectToolCallById = createSelector(
  [
    (store: RootState) => store.session.history,
    (_store: RootState, toolCallId: string) => toolCallId,
  ],
  (history, toolCallId) => findToolCallById(history, toolCallId),
);

export const selectApplyStateByToolCallId = createSelector(
  [
    (store: RootState) => store.session.codeBlockApplyStates,
    (_store: RootState, toolCallId: string) => toolCallId,
  ],
  (applyStates, toolCallId) => {
    return applyStates.states.findLast(
      (state) => state.toolCallId === toolCallId,
    );
  },
);

// Status-specific convenience selectors
export const selectPendingToolCalls = createSelector(
  (store: RootState) => store.session.history,
  (history) => findAllCurToolCallsByStatus(history, "generated"),
);

export const selectDoneApplyStates = createSelector(
  (store: RootState) => store.session.codeBlockApplyStates.states,
  (states) => states.filter((applyState) => applyState.status === "done"),
);

/**
 * 「done」状態のうち、ユーザーの承認/却下を待つべき適用状態だけを返す。
 * 自動承認ポリシーの編集ツールは handleApplyStateUpdate 側で acceptDiff が
 * 自動送信されるため、done から closed への往復中にツールバーへ
 * 承認/却下ボタンを一瞬表示しないよう除外する。
 * - toolCallId を持たない適用(チャットのコードブロック)は常に手動承認
 * - canceled のツール呼び出しに紐づく適用は、差分を手動で解決させるため残す
 */
export const selectPendingManualApplyStates = createSelector(
  [
    (store: RootState) => store.session.codeBlockApplyStates.states,
    (store: RootState) => store.session.history,
    (store: RootState) => store.ui.toolSettings,
  ],
  (states, history, toolSettings): ApplyState[] =>
    states.filter((applyState) => {
      if (applyState.status !== "done") {
        return false;
      }
      if (applyState.toolCallId === undefined || applyState.toolCallId === "") {
        return true;
      }
      const toolCallState = findToolCallById(history, applyState.toolCallId);
      if (!toolCallState) {
        return true;
      }
      if (toolCallState.status === "canceled") {
        return true;
      }
      return (
        resolveStaticToolPolicy(toolSettings, toolCallState) !==
        "allowedWithoutPermission"
      );
    }),
);
