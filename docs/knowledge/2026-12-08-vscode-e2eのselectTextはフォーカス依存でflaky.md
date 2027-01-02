---
name: vscode-e2eのselectTextはフォーカス依存でflaky
copyright: © 2026 Schwarzemona All rights reserved.
---

# vscode-e2eのselectTextはフォーカス依存でflaky

## 事実

- `TextEditor.selectText(text)` は「テキスト検索 → `setCursor` → `Shift+右矢印`×文字数 → 選択DOM(`.selected-text`)を2秒待機」の順で動作する。
- `Shift+右矢印` はSeleniumのdriver actionsで**フォーカス中の要素**へ送られる。そのためGUIトグルや通知クリア直後などエディタにフォーカスが戻りきっていないとキーが行き場を失い、「Text selection did not appear」で間欠失敗する。
- 本フォークの `@redhat-developer/page-objects`（node_modulesにパッチ済み）には `TextEditor.focus()` / `hasFocus()` が追加されており、型定義（`TextEditor.d.ts`）にも存在する。`focus()` は `focused` クラスを確認する。

## フォーカスには2系統ある

- `TextEditor.focus()`（フォーク版page-objects）が見る `focused` クラスは **VS Code 内部フォーカス**。一方、driver actions の W3C キー送信は **DOM の `activeElement`** 宛。webview などに DOM フォーカスが留まっていると、`focus()` が成功していてもキーが黙って失われる。
- 両系統を確実に揃えるには `editor.click()`（エディタコンテナへの実クリック）が確実。`clearText` も同じ手法を採用済み。

## 対処

- `extensions/vscode/e2e/TestUtils.ts` の `selectTextWithRetry(editor, text, timeout)` を使う。毎回 `editor.click()` → `editor.focus()` → `Ctrl+A` → `getSelection()` で選択DOM実在検証、を `waitForSuccess` でリトライする。`Ctrl+A` が失敗した場合のみ `selectText` へフォールバックする。
- `waitForSuccess` は失敗時に最後の根本エラーを `Last error:` として例外メッセージへ添える（どのステップの失敗か直接分かる）。
- `selectText` は再実行しても副作用がない（再検索→カーソル再設定→再選択）ためリトライ安全。ただし `Shift+右矢印` を使うためフォーカスが弱いと失敗しやすい。`Ctrl+A` は単発のキー操作で、テスト側が「エディタ内に対象テキストのみ」を用意している限り安定しやすい。
- 選択結果の追加検証（`getSelectedText` 等）はclipboard依存で逆に不安定なため行わない。page-objects側が選択DOMとステータスバー選択数の待機を既に持つ。

## 運用メモ

- e2eテストは `extensions/vscode` で `npm run e2e:compile`（`tsc -p ./tsconfig.e2e.json`）により `e2e/_output` へJSを出力し、テスト実行は `_output` のJSを使う。ソース編集後はコンパイル必須。
- フォーマッタの書き込みとコンパイルが競合すると `_output` が古いままになることがある。その場合は再コンパイルして `_output` 内を grep で確認する。
