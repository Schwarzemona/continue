---
copyright: © 2026 Schwarzemona All rights reserved.
---

# VS Code webviewの状態永続化は3層階層

## 概要

Continue GUI(webview)で状態を「いつまで保持するか」によって選ぶべき手段が変わる。

| 手段                                   | 保持される範囲                 | 失われる条件   |
| :------------------------------------- | :----------------------------- | :------------- |
| メモリ(変数・Redux・ルーター)          | webview生存中のみ              | webview再生成  |
| `acquireVsCodeApi().setState/getState` | webviewのreload/再生成をまたぐ | ウィンドウ終了 |
| `localStorage`                         | ウィンドウ再起動をまたぐ(恒久) | 明示削除       |

## 重要な事実

- サイドバーのGUI webviewは `registerWebviewViewProvider(..., { webviewOptions: { retainContextWhenHidden: true } })` で登録されている(`extensions/vscode/src/extension/VsCodeExtension.ts`)。したがってビューの非表示/再表示やタブ切り替えではメモリ状態(react-routerのルーター状態を含む)がそのまま保持され、メモリだけのキャッシュ層を追加しても無意味
- webview state(`setState/getState`)は **単一のslot** しか持たない。他機能と共用するため `{ configPanel: {...} } のようにキーで名前空間化する(`gui/src/util/webviewState.ts`)
- `sessionStorage` は webview の opaque origin の仕様上 reload を保証できず、永続化手段として不適
- JetBrains など `vscode` API が無い環境では `typeof vscode === "undefined"` で検出して no-op にフォールバックする(`typeof` は未宣言識別子でも ReferenceError にならない)

## react-router v7 の createMemoryRouter 復元

memory router は reload で初期ルート(`/`)に戻る。localStorage/webview state から初期ルートを復元するには opts の `initialEntries` を **直接** 渡す(`hydration: { initialEntries }` ではない。`hydrationData` はデータローダー用の別物)。

```ts
const router = createMemoryRouter(routes, {
  initialEntries: [getInitialRouteFromCache()],
});
```
