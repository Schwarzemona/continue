---
copyright: © 2026 Schwarzemona All rights reserved.
---

# 080 - 設定パネルの開閉状態はwebview一時キャッシュに保存する

## 状態

受理済み

## 背景

設定パネルの開閉はルート(`/config?tab=...`=開、`/`=閉)が唯一の情報源で、`createMemoryRouter` は webview reload で初期ルート(`/`)に戻るため、開いていた状態が失われる。恒久保存(localStorage)で復元する案もあったが、userの意図は「ウィンドウを終了すればリセットされる一時キャッシュ」であり、恒久保存は過剰である。

## 決定

開閉状態とアクティブカテゴリ `{ open, tab }` は VS Code 公式の webview 一時キャッシュ `acquireVsCodeApi().setState/getState`(`gui/src/util/webviewState.ts`)にのみ保存し、localStorage は使わない。

- 保存は `ChatConfigKeepAlive` の location 変化時、復元は `createMemoryRouter` の `initialEntries` で行う
- webview state は単一slotのため `configPanel` キーで名前空間化する
- 閉じるときも最後のカテゴリは保持し、次回開くときの復元元にする
- 保存値の復元時は `isConfigTab` で不正値を除外し既定カテゴリへフォールバックする
- `vscode` API が無い環境(JetBrains等)では no-op にフォールバックする

## 影響

- プラス: 「ウィンドウを終了すればリセット」という一時キャッシュの semantics が保証される
- プラス: webview の reload/再生成(Reload Webviews、ビュー移動)をまたいで状態が復元する
- プラス: 恒久保存と違い設定の誤保存が残り続けない
- マイナス: ウィンドウ再起動後は開かない(仕様)。localStorageで保存しているパネル幅と挙動の層が異なる
- マイナス: webview state は単一slotのため、他機能が同じslotへ書く場合はキーの統合が必須(保守コスト)
