// File name: configPanelState.ts
// © 2026 Schwarzemona All rights reserved.
import { getLocalStorage, setLocalStorage } from "../../util/localStorage";
import {
  buildConfigRoute,
  DEFAULT_CONFIG_TAB,
  isConfigTab,
  ROUTES,
} from "../../util/navigation";
import {
  getConfigPanelCache,
  setConfigPanelCache,
} from "../../util/webviewState";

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

/**
 * 開閉状態の唯一の情報源はルート(/config=開, その他=閉)。
 * Chat/Config がマウントされる / と /config でのみ呼び出され、
 * その状態を webview の一時キャッシュ(setState)に保存して reload 後に復元する。
 * 恒久保存ではなく、ウィンドウを終了すればリセットされる。
 */
export function saveConfigPanelOpenState(
  pathname: string,
  search: string,
): void {
  if (pathname === ROUTES.CONFIG) {
    const tab = new URLSearchParams(search).get("tab");
    setConfigPanelCache({
      open: true,
      tab: isConfigTab(tab) ? tab : DEFAULT_CONFIG_TAB,
    });
    return;
  }
  // 閉じても最後に開いていたカテゴリは保持し、次回開くときの復元元にする
  const previousTab = getConfigPanelCache()?.tab ?? DEFAULT_CONFIG_TAB;
  setConfigPanelCache({ open: false, tab: previousTab });
}

/**
 * webview reload 後に復元すべき初期ルートを返す。
 * 開いていた場合は最後に見ていたカテゴリで開き、閉じていた場合は会話のみ表示する。
 */
export function getConfigPanelInitialRoute(): string {
  const cache = getConfigPanelCache();
  if (cache?.open !== true) {
    return ROUTES.HOME;
  }
  return buildConfigRoute(cache.tab);
}
