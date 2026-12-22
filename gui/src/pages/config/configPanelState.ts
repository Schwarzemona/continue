// File name: configPanelState.ts
// © 2026 Schwarzemona All rights reserved.
import { getLocalStorage, setLocalStorage } from "../../util/localStorage";

export const DEFAULT_CONFIG_PANEL_WIDTH = 400;
export const MIN_CONFIG_PANEL_WIDTH = 300;
export const MAX_CONFIG_PANEL_WIDTH = 640;

/** パネル左端のドラッグハンドル幅(px)。Tailwind の w-1 と一致させる */
export const CONFIG_PANEL_HANDLE_WIDTH = 4;

/** 会話欄に残す最低幅(px)。これ未満では会話が使用不能になる */
export const MIN_CHAT_AREA_WIDTH = 240;

export const clampConfigPanelWidth = (width: number) =>
  Math.min(Math.max(width, MIN_CONFIG_PANEL_WIDTH), MAX_CONFIG_PANEL_WIDTH);

/**
 * 会話欄の最低幅を確保しつつ、コンテナ内に収まるパネル幅を求める。
 * コンテナが狭いときはパネルをさらに縮め、右端がウィンドウ端から
 * 離れたりウィンドウ外へ押し出されたりしないようにする。
 */
export function fitConfigPanelWidth(
  requestedWidth: number,
  containerWidth: number,
): number {
  // 計測前(0)やハンドル幅以下のコンテナでは、まず許可範囲に収める
  if (containerWidth <= CONFIG_PANEL_HANDLE_WIDTH) {
    return clampConfigPanelWidth(requestedWidth);
  }

  const available =
    containerWidth - CONFIG_PANEL_HANDLE_WIDTH - MIN_CHAT_AREA_WIDTH;

  if (available >= MIN_CONFIG_PANEL_WIDTH) {
    return Math.min(clampConfigPanelWidth(requestedWidth), available);
  }

  // 会話欄の最低幅を確保できないほど狭い場合は、コンテナ内に収まる範囲まで縮める
  return Math.min(
    MIN_CONFIG_PANEL_WIDTH,
    containerWidth - CONFIG_PANEL_HANDLE_WIDTH,
  );
}

export function getConfigPanelWidth(): number {
  return clampConfigPanelWidth(
    getLocalStorage("configPanelWidth") ?? DEFAULT_CONFIG_PANEL_WIDTH,
  );
}

export function setConfigPanelWidth(width: number): void {
  setLocalStorage("configPanelWidth", clampConfigPanelWidth(width));
}
