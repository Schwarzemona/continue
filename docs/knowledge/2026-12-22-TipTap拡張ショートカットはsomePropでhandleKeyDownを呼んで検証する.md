---
name: TipTap拡張ショートカットはsomePropでhandleKeyDownを呼んで検証する
copyright: © 2026 Schwarzemona All rights reserved.
---

# TipTap拡張ショートカットはsomePropでhandleKeyDownを呼んで検証する

## 事実

- TipTap の `addKeyboardShortcuts` は `prosemirror-keymap` のプラグイン `handleKeyDown` として登録される。テストは
  `editor.view.someProp("handleKeyDown", (handler) => handler(editor.view, event)) === true`
  で発火でき、フォーカスも DOM への実イベントディスパッチも不要。
- キー名解決は `w3c-keyname` の `keyName(event)`（`event.key` 基準）に `prosemirror-keymap` の `modifiers()`（`event.altKey` / `ctrlKey` / `metaKey`）を前置して照合する。`Mod-` は `prosemirror-keymap` がモジュール読込時の `navigator.platform` Mac 判定で `Cmd` または `Ctrl` へ解決する。
- jsdom の `navigator.platform` は空文字なので、テスト環境では `Mod` は常に `Ctrl` に解決される。テスト側でも同じ判定式を再現して modifier を選べばプラットフォーム非依存に書ける。`navigator.platform` は TS の lib で非推奨なので `(navigator as unknown as { platform?: string }).platform` のように読んで非推奨ヒントを避ける。
- 段落分割の確認は `editor.state.doc.forEach((node) => texts.push(node.textContent))` で段落配列として取る。`editor.commands.insertContent("x")` 後はキャレットが末尾なので `["x", ""]` になる。
- `renderWithProviders(<Chat />)` + `getMainEditor()`（`gui/src/util/test/utils.ts`）経由で検証すると、実際の拡張登録順（base keymap と拡張 keymap の前後関係）まで含めて検証できる。unit のような簡易 `new Editor({...})` では拡張側のキー割り当て（`createEditorConfig` 内）は再現できない。
- 送信の有無は `store.getState().session.history.length` と、`ideMessenger.chatResponse` に置いた応答テキストの不在で判定できる。

## 注意点

- `ToolTip`（Radix ラッパ）は単一 child を予期する。children を2つ渡すと `Element type is invalid: expected a string ... but got: undefined` で全テストが落ち、原因が案内箇所のみにあると分かりにくい。
- UI 案内の固定は `data-testid` を付けた要素で行う。文言の断片を固定したい場合は `queryAllByText(/語/)` で件数を見る（完全一致の `queryByText` は修飾語を含む span と一致しない）。
- 回帰検知のため、旧挙動へ一時的に戻して失敗を確認する手順が有効（`Enter` を送信へ戻すと段落分割テストが、`Alt-Enter` を復活させると history 件数のテストが失敗した）。
- jsdom は `window.scrollBy` 未実装などの stderr を出すが無視してよい。テスト失敗の判定には影響しない。
