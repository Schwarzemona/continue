// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ILLM } from "core";
import { EXTENSION_NAME } from "core/util/constants";
import * as vscode from "vscode";

import type { Battery } from "../util/battery";
import { ContinueSettingKey } from "../util/settingsKeys";
import { getMetaKeyLabel } from "../util/util";
import {
  CONTINUE_WORKSPACE_KEY,
  getContinueWorkspaceConfig,
} from "../util/workspaceConfig";

export enum StatusBarStatus {
  Disabled,
  Enabled,
  Paused,
}

export const quickPickStatusText = (status: StatusBarStatus | undefined) => {
  switch (status) {
    case undefined:
    case StatusBarStatus.Disabled:
      return "$(circle-slash)オートコンプリートを無効にする";
    case StatusBarStatus.Enabled:
      return "$(check)オートコンプリートを有効にする";
    case StatusBarStatus.Paused:
      return "$(debug-pause)オートコンプリートを一時停止する";
  }
};

export const getStatusBarStatusFromQuickPickItemLabel = (
  label: string,
): StatusBarStatus | undefined => {
  switch (label) {
    case "$(circle-slash)オートコンプリートを無効にする":
      return StatusBarStatus.Disabled;
    case "$(check)オートコンプリートを有効にする":
      return StatusBarStatus.Enabled;
    case "$(debug-pause)オートコンプリートを一時停止する":
      return StatusBarStatus.Paused;
    default:
      return undefined;
  }
};

const statusBarItemText = (
  status: StatusBarStatus | undefined,
  loading?: boolean,
  error?: boolean,
) => {
  if (error) {
    return "$(alert)Continue(設定エラー)";
  }

  let text: string;
  switch (status) {
    case undefined:
      if (loading) {
        text = "$(loading~spin)Continue";
      } else {
        text = "Continue";
      }
      break;
    case StatusBarStatus.Disabled:
      text = "$(circle-slash)Continue";
      break;
    case StatusBarStatus.Enabled:
      text = "$(check)Continue";
      break;
    case StatusBarStatus.Paused:
      text = "$(debug-pause)Continue";
      break;
    default:
      text = "Continue";
  }

  // Append Next Edit indicator if enabled.
  const config = vscode.workspace.getConfiguration(EXTENSION_NAME);
  const nextEditEnabled =
    config.get<boolean>(ContinueSettingKey.ENABLE_NEXT_EDIT) ?? false;
  if (nextEditEnabled) {
    text += " (NE)";
  }

  return text;
};

const statusBarItemTooltip = (status: StatusBarStatus | undefined) => {
  switch (status) {
    case undefined:
    case StatusBarStatus.Disabled:
      return "クリックしてタブのオートコンプリートを有効にする";
    case StatusBarStatus.Enabled:
      const config = vscode.workspace.getConfiguration(EXTENSION_NAME);
      const nextEditEnabled =
        config.get<boolean>(ContinueSettingKey.ENABLE_NEXT_EDIT) ?? false;
      return nextEditEnabled
        ? "次の編集候補が有効です"
        : "タブのオートコンプリートが有効です";
    case StatusBarStatus.Paused:
      return "タブのオートコンプリートは一時停止しています";
  }
};

let statusBarStatus: StatusBarStatus | undefined = undefined;
let statusBarItem: vscode.StatusBarItem | undefined = undefined;
let statusBarFalseTimeout: NodeJS.Timeout | undefined = undefined;
let statusBarError: boolean = false;
let configListenerRegistered = false;

export function stopStatusBarLoading() {
  statusBarFalseTimeout = setTimeout(() => {
    setupStatusBar(StatusBarStatus.Enabled, false);
  }, 100);
}

/**
 * TODO: We should clean up how status bar is handled.
 * Ideally, there should be a single 'status' value without
 * 'loading' and 'error' booleans.
 */
export function setupStatusBar(
  status: StatusBarStatus | undefined,
  loading?: boolean,
  error?: boolean,
) {
  if (loading !== false) {
    clearTimeout(statusBarFalseTimeout);
    statusBarFalseTimeout = undefined;
  }

  // If statusBarItem hasn't been defined yet, create it
  if (!statusBarItem) {
    statusBarItem = vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Right,
    );
  }

  if (error !== undefined) {
    statusBarError = error;

    if (status === undefined) {
      status = statusBarStatus;
    }

    if (loading === undefined) {
      loading = loading;
    }
  }

  statusBarItem.text = statusBarItemText(status, loading, statusBarError);
  statusBarItem.tooltip = statusBarItemTooltip(status ?? statusBarStatus);
  statusBarItem.command = "continue.openTabAutocompleteConfigMenu";

  statusBarItem.show();
  if (status !== undefined) {
    statusBarStatus = status;
  }

  // Guard: only register this listener once. Previously it was registered on
  // every setupStatusBar() call, causing unbounded listener accumulation.
  if (!configListenerRegistered) {
    configListenerRegistered = true;
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration(CONTINUE_WORKSPACE_KEY)) {
        const enabled = getContinueWorkspaceConfig().get<boolean>(
          ContinueSettingKey.ENABLE_TAB_AUTOCOMPLETE,
        );
        if (enabled && statusBarStatus === StatusBarStatus.Paused) {
          return;
        }
        setupStatusBar(
          enabled ? StatusBarStatus.Enabled : StatusBarStatus.Disabled,
        );
      }
    });
  }
}

export function getStatusBarStatus(): StatusBarStatus | undefined {
  return statusBarStatus;
}

export function monitorBatteryChanges(battery: Battery): vscode.Disposable {
  return battery.onChangeAC((acConnected: boolean) => {
    const config = vscode.workspace.getConfiguration(EXTENSION_NAME);
    const enabled = config.get<boolean>(
      ContinueSettingKey.ENABLE_TAB_AUTOCOMPLETE,
    );
    if (!!enabled) {
      const pauseOnBattery = config.get<boolean>(
        ContinueSettingKey.PAUSE_TAB_AUTOCOMPLETE_ON_BATTERY,
      );
      setupStatusBar(
        acConnected || !pauseOnBattery
          ? StatusBarStatus.Enabled
          : StatusBarStatus.Paused,
      );
    }
  });
}

export function getAutocompleteStatusBarDescription(
  selected: string | undefined,
  { title, apiKey, providerName }: ILLM,
): string | undefined {
  if (title !== selected) {
    return undefined;
  }

  let description = "現在のオートコンプリートモデル";

  // Only set for Mistral since our default config includes Codestral without
  // an API key
  if ((apiKey === undefined || apiKey === "") && providerName === "mistral") {
    description += "(APIキーが不足しています)";
  }

  return description;
}

export function getAutocompleteStatusBarTitle(
  selected: string | undefined,
  { title }: ILLM,
): string {
  if (!title) {
    return "名前のないモデル";
  }

  if (title === selected) {
    return `$(check)${title}`;
  }

  return title;
}

const USE_FIM_MENU_ITEM_LABEL =
  "$(export)次の編集候補機能の代わりにFIMオートコンプリートを使用する";
const USE_NEXT_EDIT_MENU_ITEM_LABEL =
  "$(sparkle)FIMオートコンプリートの代わりに次の編集候補機能を使用する";

// Shows what items get rendered in the autocomplete menu.
export function getNextEditMenuItems(
  currentStatus: StatusBarStatus | undefined,
  nextEditEnabled: boolean,
): vscode.QuickPickItem[] {
  if (currentStatus !== StatusBarStatus.Enabled) return [];

  return [
    {
      label: nextEditEnabled
        ? USE_FIM_MENU_ITEM_LABEL
        : USE_NEXT_EDIT_MENU_ITEM_LABEL,
      description: getMetaKeyLabel() + " + K, " + getMetaKeyLabel() + " + N",
    },
  ];
}

// Checks if the current selected option is a Next Edit toggle label.
export function isNextEditToggleLabel(label: string): boolean {
  return (
    label === USE_FIM_MENU_ITEM_LABEL || label === USE_NEXT_EDIT_MENU_ITEM_LABEL
  );
}

// Updates the config once Next Edit is toggled.
export function handleNextEditToggle(
  label: string,
  config: vscode.WorkspaceConfiguration,
) {
  const isEnabling = label === USE_NEXT_EDIT_MENU_ITEM_LABEL;

  config.update(
    ContinueSettingKey.ENABLE_NEXT_EDIT,
    isEnabling,
    vscode.ConfigurationTarget.Global,
  );
}
