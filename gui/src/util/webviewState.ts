// File name: webviewState.ts
// © 2026 Schwarzemona All rights reserved.
import { DEFAULT_CONFIG_TAB, isConfigTab, type ConfigTab } from "./navigation";

/**
 * acquireVsCodeApi() が提供する webview 専用の一時キャッシュ。
 * webview の reload(再生成)をまたいで保持されるが、
 * VS Code のウィンドウを終了すると破棄される(恒久保存ではない)。
 */
interface VsCodeWebviewStateApi {
  getState(): unknown;
  setState(state: unknown): void;
}

declare const vscode: VsCodeWebviewStateApi | null | undefined;

/** webview state 内で設定パネルの値を入れるキー */
const CONFIG_PANEL_STATE_KEY = "configPanel";

/** 設定パネルの開閉キャッシュ */
export interface ConfigPanelCache {
  open: boolean;
  tab: ConfigTab;
}

function getVsCodeApi(): VsCodeWebviewStateApi | undefined {
  // JetBrains など vscode API が無い環境では未使用扱いにする
  if (
    typeof vscode === "undefined" ||
    vscode === null ||
    typeof vscode.getState !== "function" ||
    typeof vscode.setState !== "function"
  ) {
    return undefined;
  }
  return vscode;
}

/** webview state をオブジェクトとして読み出す(未保存・不正値は {}) */
function readWebviewState(): Record<string, unknown> {
  const state = getVsCodeApi()?.getState();
  if (typeof state !== "object" || state === null || Array.isArray(state)) {
    return {};
  }
  return state as Record<string, unknown>;
}

/** 保存済みの設定パネルキャッシュを返す。不正な tab は既定カテゴリに正規化 */
export function getConfigPanelCache(): ConfigPanelCache | undefined {
  const cached = readWebviewState()[CONFIG_PANEL_STATE_KEY];
  if (typeof cached !== "object" || cached === null) {
    return undefined;
  }
  const { open, tab } = cached as Partial<ConfigPanelCache>;
  if (typeof open !== "boolean") {
    return undefined;
  }
  return { open, tab: isConfigTab(tab) ? tab : DEFAULT_CONFIG_TAB };
}

/** 設定パネルキャッシュを webview state に保存する(vscode API 無し環境では no-op) */
export function setConfigPanelCache(cache: ConfigPanelCache): void {
  const api = getVsCodeApi();
  if (!api) {
    return;
  }
  api.setState({
    ...readWebviewState(),
    [CONFIG_PANEL_STATE_KEY]: cache,
  });
}
