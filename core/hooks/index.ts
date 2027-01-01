// File name: index.ts
// © 2026 Schwarzemona All rights reserved.
/**
 * フック発火API（core共通）。
 *
 * 有効化はglobalContext.jsonのsharedConfig.enableHooksだけが正で、
 * 既定はOFF。OFFのときは即no-opになる。
 * 設定（settings.json系）はcwdごとにキャッシュし、一定時間で読み直す。
 */

import { GlobalContext } from "../util/GlobalContext.js";
import { Logger } from "../util/Logger.js";

import { loadHooksConfig, type LoadedHooksConfig } from "./hookConfig.js";
import { runHooks } from "./hookRunner.js";
import type {
  HookEventResult,
  HookInput,
  HooksConfig,
  NotificationInput,
  PostToolUseFailureInput,
  PostToolUseInput,
  PreCompactInput,
  PreToolUseInput,
  SessionEndInput,
  SessionEndReason,
  SessionStartInput,
  SessionStartSource,
  StopInput,
  UserPromptSubmitInput,
} from "./types.js";

export * from "./types.js";
export { getMatchingHookGroups, loadHooksConfig } from "./hookConfig.js";
export type { LoadedHooksConfig } from "./hookConfig.js";
export { runHooks } from "./hookRunner.js";

/** 呼び出し側（CLI/GUI）が渡すセッション情報 */
export interface HookContext {
  cwd: string;
  sessionId?: string;
  permissionMode?: string;
  transcriptPath?: string;
}

const NOOP_RESULT: HookEventResult = { blocked: false, results: [] };

const CONFIG_CACHE_TTL_MS = 5_000;
const configCache = new Map<
  string,
  { loaded: LoadedHooksConfig; loadedAt: number }
>();

export function isHooksEnabled(): boolean {
  try {
    return new GlobalContext().getSharedConfig().enableHooks ?? false;
  } catch (error) {
    Logger.warn(`フック有効フラグの読み取りに失敗: ${String(error)}`);
    return false;
  }
}

export function setHooksEnabled(enabled: boolean): void {
  new GlobalContext().updateSharedConfig({ enableHooks: enabled });
  configCache.clear();
}

function getLoadedConfig(cwd: string): LoadedHooksConfig {
  const cached = configCache.get(cwd);
  if (cached && Date.now() - cached.loadedAt < CONFIG_CACHE_TTL_MS) {
    return cached.loaded;
  }
  const loaded = loadHooksConfig(cwd);
  configCache.set(cwd, { loaded, loadedAt: Date.now() });
  return loaded;
}

export interface HooksStatus {
  enabled: boolean;
  /** settings.json側のdisableAllHooks */
  disabledBySettings: boolean;
  config: HooksConfig;
}

export function getHooksStatus(cwd: string): HooksStatus {
  const loaded = getLoadedConfig(cwd);
  return {
    enabled: isHooksEnabled(),
    disabledBySettings: loaded.disabled,
    config: loaded.hooks,
  };
}

function commonFields(ctx: HookContext) {
  return {
    session_id: ctx.sessionId ?? "",
    transcript_path: ctx.transcriptPath ?? "",
    cwd: ctx.cwd,
    permission_mode: ctx.permissionMode,
  };
}

export async function fireHookEvent(
  ctx: HookContext,
  input: HookInput,
): Promise<HookEventResult> {
  if (!isHooksEnabled()) {
    return NOOP_RESULT;
  }
  const loaded = getLoadedConfig(ctx.cwd);
  if (loaded.disabled || Object.keys(loaded.hooks).length === 0) {
    return NOOP_RESULT;
  }
  try {
    return await runHooks(loaded.hooks, input, ctx.cwd);
  } catch (error) {
    Logger.warn(
      `フックイベント ${input.hook_event_name} の実行に失敗: ${String(error)}`,
    );
    return NOOP_RESULT;
  }
}

export function firePreToolUse(
  ctx: HookContext,
  toolName: string,
  toolInput: unknown,
  toolUseId: string,
): Promise<HookEventResult> {
  const input: PreToolUseInput = {
    ...commonFields(ctx),
    hook_event_name: "PreToolUse",
    tool_name: toolName,
    tool_input: toolInput,
    tool_use_id: toolUseId,
  };
  return fireHookEvent(ctx, input);
}

export function firePostToolUse(
  ctx: HookContext,
  toolName: string,
  toolInput: unknown,
  toolResponse: unknown,
  toolUseId: string,
): Promise<HookEventResult> {
  const input: PostToolUseInput = {
    ...commonFields(ctx),
    hook_event_name: "PostToolUse",
    tool_name: toolName,
    tool_input: toolInput,
    tool_response: toolResponse,
    tool_use_id: toolUseId,
  };
  return fireHookEvent(ctx, input);
}

export function firePostToolUseFailure(
  ctx: HookContext,
  toolName: string,
  toolInput: unknown,
  toolUseId: string,
  error: string,
  isInterrupt?: boolean,
): Promise<HookEventResult> {
  const input: PostToolUseFailureInput = {
    ...commonFields(ctx),
    hook_event_name: "PostToolUseFailure",
    tool_name: toolName,
    tool_input: toolInput,
    tool_use_id: toolUseId,
    error,
    is_interrupt: isInterrupt,
  };
  return fireHookEvent(ctx, input);
}

export function fireUserPromptSubmit(
  ctx: HookContext,
  prompt: string,
): Promise<HookEventResult> {
  const input: UserPromptSubmitInput = {
    ...commonFields(ctx),
    hook_event_name: "UserPromptSubmit",
    prompt,
  };
  return fireHookEvent(ctx, input);
}

export function fireSessionStart(
  ctx: HookContext,
  source: SessionStartSource,
  model?: string,
): Promise<HookEventResult> {
  const input: SessionStartInput = {
    ...commonFields(ctx),
    hook_event_name: "SessionStart",
    source,
    model,
  };
  return fireHookEvent(ctx, input);
}

export function fireSessionEnd(
  ctx: HookContext,
  reason: SessionEndReason,
): Promise<HookEventResult> {
  const input: SessionEndInput = {
    ...commonFields(ctx),
    hook_event_name: "SessionEnd",
    reason,
  };
  return fireHookEvent(ctx, input);
}

export function fireStop(
  ctx: HookContext,
  lastAssistantMessage?: string,
): Promise<HookEventResult> {
  const input: StopInput = {
    ...commonFields(ctx),
    hook_event_name: "Stop",
    stop_hook_active: true,
    last_assistant_message: lastAssistantMessage,
  };
  return fireHookEvent(ctx, input);
}

export function fireNotification(
  ctx: HookContext,
  message: string,
  notificationType: string,
  title?: string,
): Promise<HookEventResult> {
  const input: NotificationInput = {
    ...commonFields(ctx),
    hook_event_name: "Notification",
    message,
    title,
    notification_type: notificationType,
  };
  return fireHookEvent(ctx, input);
}

export function firePreCompact(
  ctx: HookContext,
  trigger: "manual" | "auto",
  customInstructions: string | null = null,
): Promise<HookEventResult> {
  const input: PreCompactInput = {
    ...commonFields(ctx),
    hook_event_name: "PreCompact",
    trigger,
    custom_instructions: customInstructions,
  };
  return fireHookEvent(ctx, input);
}
