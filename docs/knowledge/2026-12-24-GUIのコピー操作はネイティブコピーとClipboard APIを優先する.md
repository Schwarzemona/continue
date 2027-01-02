---
name: GUIのコピー操作はネイティブコピーとClipboard APIを優先する
copyright: © 2026 Schwarzemona All rights reserved.
---

# GUIのコピー操作はネイティブコピーとClipboard APIを優先する

## 事実

- `Layout` で `Ctrl+C` / `Cmd+C` を補完し、`window.getSelection().toString()` を後から `navigator.clipboard.writeText` すると、ネイティブコピーの結果を上書きする。
- `window.getSelection().toString()` は `input` / `textarea` の選択を拾わない場合があり、ブロック要素をまたいだ選択ではネイティブコピーと同じ結果になるとは限らない。
- TipTap の `handleVSCMetaKeyIssues` は、選択範囲の有無を確認せずに `Mod+C` / `Mod+X` を処理すると、空文字をクリップボードへ書いたり、ネイティブコピーを `preventDefault` で止める可能性がある。
- TipTap の `editor.state.doc.textBetween(from, to)` にブロック区切りを渡さない場合、複数段落のコピーで段落境界の改行が失われうる。
- TipTap で段落境界を保持してコピーするには `textBetween(from, to, "\n")` を使う。
- `document.execCommand("copy")` / `document.execCommand("cut")` は deprecated であり、環境依存の失敗を起こしうる。コピー・カットでは Clipboard API を先に試し、失敗時のみ `execCommand` へ退避する。
- 現在の GUI には右クリック用の独自コンテキストメニューはない。右クリックコピーは VS Code / Electron / ブラウザのネイティブメニューに依存する。

## 注意点

- `isWebEnvironment()` は `navigator.userAgent` に `Electron` を含まない場合のみ Web 環境とみなす。VS Code Webview の環境判定はこの前提に依存する。
- `useCopy` は `navigator.clipboard.writeText` の失敗を握りつぶし、成功していなくても UI 上はコピー済み表示になる。手動コピー修正とは別問題として扱う。
- TipTap 入力欄がフォーカスしていると判断される場合、`handleVSCMetaKeyIssues` がチャット履歴側の選択ではなく入力欄側の選択を処理する。フォーカス判定が stale な ref に依存しているため、右クリックコピー失敗時は選択範囲喪失・フォーカス移動も疑う。
