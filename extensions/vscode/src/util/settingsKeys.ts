// File name: settingsKeys.ts
// © 2026 Schwarzemona All rights reserved.
/**
 * package.json の configuration に定義された設定キー（`continue.` 以降の部分）。
 * 連番接頭辞は設定画面の表示順を制御するためのものなので、
 * package.json のプロパティ名を変更する場合は必ず対で更新する。
 */
export enum ContinueSettingKey {
  SHOW_INLINE_TIP = "showInlineTip",
  ENABLE_QUICK_ACTIONS = "enableQuickActions",
  ENABLE_TAB_AUTOCOMPLETE = "enableTabAutocomplete",
  ENABLE_NEXT_EDIT = "enableNextEdit",
  PAUSE_TAB_AUTOCOMPLETE_ON_BATTERY = "pauseTabAutocompleteOnBattery",
  PAUSE_CODEBASE_INDEX_ON_START = "pauseCodebaseIndexOnStart",
  ENABLE_CONSOLE = "enableConsole",
  REMOTE_CONFIG_SERVER_URL = "remoteConfigServerUrl",
  USER_TOKEN = "remoteConfigUserToken",
  REMOTE_CONFIG_SYNC_PERIOD = "remoteConfigSyncPeriod",
}
