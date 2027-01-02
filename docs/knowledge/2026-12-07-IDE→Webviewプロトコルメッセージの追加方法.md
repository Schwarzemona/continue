---
name: IDE→Webviewプロトコルメッセージの追加方法
copyright: © 2026 Schwarzemona All rights reserved.
---

# IDE→Webviewプロトコルメッセージの追加方法

VS Code拡張(またはJetBrains)からGUI webviewへ直接メッセージを送る手順。

## 手順

1. **型定義**: `core/protocol/ideWebview.ts` の `ToWebviewFromIdeProtocol` に追加する。
   ```typescript core/protocol/ideWebview.ts
   toggleHistorySidebar: [undefined, void];
   ```
   前半が送信データ型、後半がwebview側のハンドラの戻り値型。
2. **送信側(VS Code)**: `sidebar.webviewProtocol.request("toggleHistorySidebar", undefined)` で送る(`extensions/vscode/src/commands.ts` から参照可能)。
3. **受信側(GUI)**: `useWebviewListener("toggleHistorySidebar", async () => { ... })` で受ける。レスポンダの `respond` はフック側が自動で行う。

## 要点

- `core/protocol/passThrough.ts` への追加は**不要**。passThroughは webview↔core の中継一覧であり、IDE→webviewの直接通信には関係しない。
- 受信登録場所として `gui/src/hooks/ParallelListeners.tsx` が適する。これは `App.tsx` で `RouterProvider` の外に常時マウントされるため、GUIが `/config` など別ルート表示中でもメッセージを受けられる。ルート内のページコンポーネントで購読すると、そのルート表示中のみ発火になる。
- JetBrains Kotlin側(`IdeProtocolClient.kt`)でハンドラを実装しなければ JetBrains では不発火(型は通る)。

## 実績

- 2026-12-07 テーマ「チャット履歴サイドバーの表示切替と幅のリサイズ」で `toggleHistorySidebar` を追加し、`continue.viewHistory` コマンドを `/history` 遷移からサイドバートグルへ変更した。
