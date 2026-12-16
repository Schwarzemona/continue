// File name: settingsKeys.ts
// © 2026 Schwarzemona All rights reserved.
/**
 * package.json の configuration に定義された設定キー（`continue.` 以降の部分）。
 * 連番接頭辞は設定画面の表示順を制御するためのものなので、
 * package.json のプロパティ名を変更する場合は必ず対で更新する。
 */
export enum ContinueSettingKey {
  SHOW_INLINE_TIP = "01ShowInlineTip",
  ENABLE_QUICK_ACTIONS = "03EnableQuickActions",
  ENABLE_TAB_AUTOCOMPLETE = "04EnableTabAutocomplete",
  ENABLE_NEXT_EDIT = "05EnableNextEdit",
  PAUSE_TAB_AUTOCOMPLETE_ON_BATTERY = "06PauseTabAutocompleteOnBattery",
  PAUSE_CODEBASE_INDEX_ON_START = "07PauseCodebaseIndexOnStart",
  ENABLE_CONSOLE = "08EnableConsole",
  REMOTE_CONFIG_SERVER_URL = "09RemoteConfigServerUrl",
  USER_TOKEN = "10UserToken",
  REMOTE_CONFIG_SYNC_PERIOD = "11RemoteConfigSyncPeriod",
}
