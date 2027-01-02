// File name: cliHooks.ts
// © 2026 Schwarzemona All rights reserved.
/**
 * CLI側のフック配線ヘルパー。
 * エンジン本体はcore/hooksにあり、ここではCLIのセッション情報を渡すだけ。
 */

import {
  fireSessionEnd,
  fireSessionStart,
  isHooksEnabled,
  type HookContext,
} from "core/hooks/index.js";
import type { SessionEndReason, SessionStartSource } from "core/hooks/types.js";

import { services } from "../services/index.js";
import { getCurrentSession } from "../session.js";

export function getCliHookContext(): HookContext {
  let sessionId: string | undefined;
  try {
    sessionId = getCurrentSession().sessionId;
  } catch {
    sessionId = undefined;
  }

  let permissionMode: string | undefined;
  try {
    permissionMode = services.toolPermissions.isReady()
      ? services.toolPermissions.getState().currentMode
      : undefined;
  } catch {
    permissionMode = undefined;
  }

  return {
    cwd: process.cwd(),
    sessionId,
    permissionMode,
  };
}

let sessionStartedForId: string | undefined;
let pendingSessionEndReason: SessionEndReason = "other";

export async function fireCliSessionStart(
  source: SessionStartSource,
): Promise<void> {
  if (!isHooksEnabled()) {
    return;
  }
  const ctx = getCliHookContext();
  if ((ctx.sessionId ?? "") !== "" && sessionStartedForId === ctx.sessionId) {
    return;
  }
  sessionStartedForId = ctx.sessionId;
  await fireSessionStart(ctx, source);
}

export function setPendingSessionEndReason(reason: SessionEndReason): void {
  pendingSessionEndReason = reason;
}

export async function fireCliSessionEnd(
  reason?: SessionEndReason,
): Promise<void> {
  if ((sessionStartedForId ?? "") === "") {
    return;
  }
  sessionStartedForId = undefined;
  await fireSessionEnd(getCliHookContext(), reason ?? pendingSessionEndReason);
}
