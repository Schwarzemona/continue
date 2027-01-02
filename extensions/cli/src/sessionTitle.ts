// File name: sessionTitle.ts
// © 2026 Schwarzemona All rights reserved.
/**
 * CLIのセッションタイトル自動生成。
 *
 * TUI（useChat.stream.helpers）とヘッドレス（commands/chat）の両経路が
 * ここを通る。生成は非同期で数十秒かかり得るため、開始時に掴んだ
 * セッションIDと完了時の現在セッションが一致し、タイトルがまだ既定値の
 * 場合だけ書き込む（/clear・新規セッション・手動リネームの上書き防止）。
 * 生成中は同じセッションで二重に走らせず、失敗が続く場合は
 * セッション内で一定回数で打ち切る。
 */
import type { ModelConfig } from "@continuedev/config-yaml";
import type { BaseLlmApi } from "@continuedev/openai-adapters";
import type { ChatHistoryItem } from "core/index.js";
import { ChatDescriber } from "core/util/chatDescriber.js";
import { GlobalContext } from "core/util/GlobalContext.js";
import { renderChatMessage } from "core/util/messageContent.js";

import { DEFAULT_SESSION_TITLE } from "./constants/session.js";
import { getCurrentSession, updateSessionTitle } from "./session.js";
import { logger } from "./util/logger.js";

/** 失敗がこの回数に達したら、そのセッションでは生成を諦める */
export const MAX_TITLE_GENERATION_FAILURES = 3;

interface TitleGenerationState {
  inFlight: boolean;
  failures: number;
}

const titleGenerationStates = new Map<string, TitleGenerationState>();

/**
 * ヘッドレスでタイトル生成すべき初回応答かどうか。
 * isFirstMessage を落とす前に判定すること（落とした後だと常に false になり、
 * ヘッドレスではタイトルが一度も生成されなかった）。
 */
export function isFirstAssistantResponse(
  isFirstMessage: boolean,
  resume: boolean | undefined,
): boolean {
  return isFirstMessage && resume !== true;
}

/** テスト用: 生成状態をリセットする */
export function resetSessionTitleGenerationState(): void {
  titleGenerationStates.clear();
}

/**
 * GUIと共通の共有設定（globalContext.json の sharedConfig）で
 * タイトル生成が無効化されているか。
 */
export function isSessionTitleGenerationDisabled(): boolean {
  try {
    // core/dist の型宣言経由では sharedConfig の形が解決できないため unknown で検証する
    const sharedConfig: unknown = new GlobalContext().getSharedConfig();
    return (
      typeof sharedConfig === "object" &&
      sharedConfig !== null &&
      "disableSessionTitles" in sharedConfig &&
      sharedConfig.disableSessionTitles === true
    );
  } catch {
    return false;
  }
}

/**
 * タイトル生成の材料を会話全体（user＋assistant）から組み立てる。
 * GUI側（saveCurrentSession）と同じ形で、tool/system/thinking は含めず
 * 文字数制限も設けない。assistantResponse は履歴へ
 * まだ入っていない場合があるため、末尾に無ければ補う。
 */
export function buildSessionTitleMaterial(
  history: ChatHistoryItem[],
  assistantResponse: string,
): string {
  const lines = history
    .filter((h) => h.message.role === "user" || h.message.role === "assistant")
    .map((h) => ({
      role: h.message.role,
      text: renderChatMessage(h.message).trim(),
    }))
    .filter((h) => h.text.length > 0)
    .map((h) => `${h.role}: ${h.text}`);

  const trimmedResponse = assistantResponse.trim();
  if (
    trimmedResponse &&
    !lines.some((line) => line === `assistant: ${trimmedResponse}`)
  ) {
    lines.push(`assistant: ${trimmedResponse}`);
  }

  return lines.join("\n");
}

export interface GenerateAndApplySessionTitleOptions {
  history: ChatHistoryItem[];
  assistantResponse: string;
  llmApi: BaseLlmApi | undefined | null;
  model: ModelConfig | undefined | null;
  /** テスト用に差し替え可能。既定は共有設定の参照 */
  isDisabled?: () => boolean;
  /** テスト用に差し替え可能。既定は ChatDescriber */
  describe?: (
    llmApi: BaseLlmApi,
    model: ModelConfig,
    material: string,
  ) => Promise<string | undefined>;
}

/**
 * 現在セッションのタイトルを生成して適用する。
 * 既定タイトルでない・無効化設定・生成中・失敗上限到達の場合は何もしない。
 * 適用できた場合に生成タイトルを返す。
 */
export async function generateAndApplySessionTitle(
  options: GenerateAndApplySessionTitleOptions,
): Promise<string | undefined> {
  const { history, assistantResponse, llmApi, model } = options;
  if (
    assistantResponse.trim() === "" ||
    llmApi === undefined ||
    llmApi === null ||
    model === undefined ||
    model === null
  ) {
    return undefined;
  }
  if ((options.isDisabled ?? isSessionTitleGenerationDisabled)()) {
    return undefined;
  }

  const sessionAtStart = getCurrentSession();
  if (sessionAtStart.title !== DEFAULT_SESSION_TITLE) {
    return undefined;
  }
  const sessionId = sessionAtStart.sessionId;

  let state = titleGenerationStates.get(sessionId);
  if (!state) {
    state = { inFlight: false, failures: 0 };
    titleGenerationStates.set(sessionId, state);
  }
  if (state.inFlight || state.failures >= MAX_TITLE_GENERATION_FAILURES) {
    return undefined;
  }

  const material = buildSessionTitleMaterial(history, assistantResponse);
  if (!material) {
    return undefined;
  }

  state.inFlight = true;
  try {
    const describe =
      options.describe ??
      ((api, mdl, text) =>
        ChatDescriber.describeWithBaseLlmApi(api, mdl, text));
    const generatedTitle = await describe(llmApi, model, material);
    if (generatedTitle === undefined || generatedTitle === "") {
      state.failures += 1;
      return undefined;
    }

    // 生成中にセッションが切り替わった／手動リネームされた場合は書かない
    const currentSession = getCurrentSession();
    if (
      currentSession.sessionId !== sessionId ||
      currentSession.title !== DEFAULT_SESSION_TITLE
    ) {
      logger.debug(
        "Session changed during title generation; discarding title",
        { sessionId, generated: generatedTitle },
      );
      return undefined;
    }

    updateSessionTitle(generatedTitle);
    logger.debug("Generated session title", {
      sessionId,
      generated: generatedTitle,
    });
    return generatedTitle;
  } catch (error) {
    state.failures += 1;
    logger.debug("Session title generation failed:", error);
    return undefined;
  } finally {
    state.inFlight = false;
  }
}
