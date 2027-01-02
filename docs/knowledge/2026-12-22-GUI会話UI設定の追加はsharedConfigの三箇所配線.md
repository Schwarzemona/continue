---
name: GUI会話UI設定の追加はsharedConfigの三箇所配線
copyright: © 2026 Schwarzemona All rights reserved.
---

# GUI会話UI設定の追加はsharedConfigの三箇所配線

## 事実

- 会話系UI設定(例 `ui.enterToSend`)の追加は3箇所の配線で完結する。プロトコルメッセージの追加は不要(`config/updateSharedConfig` が既存で passThrough 済み)。
  1. `core/index.d.ts` の `ContinueUIConfig` に型追加(例 `enterToSend?: boolean`)
  2. `core/config/sharedConfig.ts` の `sharedConfigSchema` にzod型追加と、`modifyAnyConfigWithSharedConfig` への `configCopy.ui.*` マッピング追加
  3. `gui/src/pages/config/sections/UserSettingsSection.tsx` に `UserSetting` トグルと `handleUpdate({ key: value })` 追加
- 永続化は `GlobalContext.updateSharedConfig` が `{ ...current, ...newValues }` の汎用マージで行われ、core側のconfig読込時に `modifyAnyConfigWithSharedConfig` が全config形態へ適用する。キー固有の処理は不要。
- デフォルト値はスキーマには持たせず、消費箇所での `?? 既定値` で決める(例 `config.ui?.enterToSend ?? false`)。`salvageSharedConfig` はセキュリティ関連キーのみ救済するため、UI設定は追加不要。

## 注意点

- GUIの `handleUpdate` は楽観更新(`dispatch(updateConfig)`)とcoreへのpostの二重更新になるが、`updateConfig` はconfig全体置換のため古いspreadを多重dispatchすると更新が消える(既知の罠)。
- テストで設定を切り替えるには `gui/src/util/test/config.ts` の `triggerConfigUpdate({ store, ideMessenger, editConfig })` を使い、`current.ui = { ...current.ui, enterToSend: true }` のように編集してからエディタのキーハンドラを検証する。
