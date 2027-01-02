---
name: 編集適用の失敗はthrowで呼び出し元へ伝播する
copyright: © 2026 Schwarzemona All rights reserved.
---

# 083 - 編集適用の失敗はthrowで呼び出し元へ伝播する

## 状態

受理済み（2026-12-23）

## 背景

編集ツール（`applyToFile` 経由）の VS Code 側経路（`ApplyManager`、`VerticalDiffManager`、`openEditorAndRevealRange`）に、失敗時にエラー応答も `updateApplyState` も出さず `return` する・例外を握りつぶして Promise を解決しない箇所が複数あった。GUI は `closed` を永久に待ち、`editToolQueue` のロックが解除されず、以後の全編集が連鎖的にハングした。さらに `openEditorAndRevealRange` の直列化フラグは失敗時に残留し、全ファイル開きが永久待機に陥った。`tab.input` が undefined のタブ（webview 系）で `getViewColumnOfFile` が TypeError を起こすことが、そのトリガーの実体だった。

## 決定

- 編集適用経路の失敗はすべて `throw` で伝播する。サイレント return を禁止する（webviewProtocol が `status: "error"` 応答へ変換し、GUI 側 `applyForEditTool` が errored 化とロック解除を行う既存契約を利用する）。
- `openEditorAndRevealRange` は async/await + try/finally で実装し、失敗は reject、モジュールレベルの直列化フラグは常に解除する。
- `applyToFile` は開こうとした対象 URI と activeTextEditor の一致を検証し、不一致なら throw する（誤ファイル適用の防止）。
- `tabGroups` 走査では `tab.input`・`input.uri` を常にオプショナルとして扱う。

## 影響

### プラス

- 「ファイルを開けるのを待って無限ハング」が構造的に消滅し、失敗は即エラー表示・ロック解除・ターン継続として回復可能になった。
- 1回の失敗が拡張全体を汚染する（フラグ残留）経路がなくなった。
- 誤ファイルへの差分適用リスクがガードされた。

### マイナス

- 従来ハングで見えなかった失敗がユーザーにエラーとして見えるようになった（ツールフローではトーストとツール出力の二重表示になり得る）。
- QuickEdit 等の fire-and-forget 呼び出し元には `.catch` の追加が必須（漏れると unhandled rejection）。
