// File name: settingsKeys.ts
// © 2026 Schwarzemona All rights reserved.
/**
 * package.json の configuration に定義された設定キー（`continue.` 以降の部分）。
 * 連番接頭辞は設定画面の表示順を制御するためのものなので、
 * package.json のプロパティ名を変更する場合は必ず対で更新する。
 */
export enum ContinueSettingKey {
  SHOW_INLINE_TIP = "01ShowInlineTip",
  ENABLE_QUICK_ACTIONS = "02EnableQuickActions",
  ENABLE_TAB_AUTOCOMPLETE = "03EnableTabAutocomplete",
  ENABLE_NEXT_EDIT = "04EnableNextEdit",
  PAUSE_TAB_AUTOCOMPLETE_ON_BATTERY = "05PauseTabAutocompleteOnBattery",
  PAUSE_CODEBASE_INDEX_ON_START = "06PauseCodebaseIndexOnStart",
  ENABLE_CONSOLE = "07EnableConsole",
  REMOTE_CONFIG_SERVER_URL = "08RemoteConfigServerUrl",
  USER_TOKEN = "09UserToken",
  REMOTE_CONFIG_SYNC_PERIOD = "10RemoteConfigSyncPeriod",
}
