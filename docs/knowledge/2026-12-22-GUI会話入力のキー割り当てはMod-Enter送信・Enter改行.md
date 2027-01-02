---
name: GUI会話入力のキー割り当てはMod-Enter送信・Enter改行
copyright: © 2026 Schwarzemona All rights reserved.
---

# GUI会話入力のキー割り当てはMod-Enter送信・Enter改行

## 事実

- 定義箇所は `gui/src/components/mainInput/TipTapEditor/utils/editorConfig.ts` の `Paragraph.addKeyboardShortcuts`。
  - `Enter` → 既定は改行のみ（`commands.first([newlineInCode, createParagraphNear, liftEmptyBlock, splitBlock])`）。設定 `ui.enterToSend` オンの場合は送信（`noContext: !useActiveFile`）
  - `Mod-Enter` → 送信（`onEnter({ useCodebase: false, noContext: !useActiveFile })`）。設定にかかわらず常に送信
  - `Shift-Enter` → 改行（`enterToSend` オン時の改行経路）
  - `Alt-Enter`（アクティブファイル同封を反転する送信）は廃止済み。反転送信キーは存在しない
- 送信経路は `Enter`（`enterToSend` オン時）/ `Mod-Enter` と送信ボタン（`InputToolbar.tsx` の `submit-input-button`）で、いずれも `noContext: !useActiveFile` を渡す。
- `ui.enterToSend`（既定 false）は sharedConfig 設定で、設定画面「会話」のトグル「エンターで送信」から切り替える。キーバインドへの反映は ref（`enterToSendRef`）経由。詳細は「GUI会話UI設定の追加はsharedConfigの三箇所配線」と「TipTapキーバインドは初回レンダーのクロージャを保持する」を参照。
- `useActiveFile` は `gui/src/redux/selectors/index.ts` の `selectUseActiveFile`（`experimental.defaultContext` に `activeFile` が含まれるか）。`noContext` が `false` のとき `resolveEditorContent.ts` の `gatherContextItems` が `currentFile` を必ず同封する。アクティブファイルを付けたい場合は設定または `@file` mention を使う。
- `@` / `/` の候補ドロップダウン開閉中は `inDropdownRef.current` が true となり、`Enter` / `Mod-Enter` は `false` を返して候補確定へ譲る。このガードは両ショートカットに必須。
- 入力ツールバーの案内は設定に連動する（`data-testid="input-newline-hint"`）。オフ時「⏎ 改行」と送信ボタン「Ctrl/Cmd + ⏎ 送信」、オン時「⇧ + ⏎ 改行」と送信ボタン「⏎ 送信」。表記は `getMetaKeyLabel()`（mac では `⌘`）で揃える。
- `LumpToolbar.tsx` は document レベルで `Mod-Enter`（保留中のツールコール承認）と `Mod-Backspace`（取消）を購読している。入力欄の `Mod-Enter`（送信）とは上流からの重複で、ツールコール保留中は両方が発火しうる。
- `Enter` が入力履歴取り出しに使われないため、`useInputHistory` の `ArrowUp` / `ArrowDown` が履歴呼び出しの唯一の経路になった。

## 注意点

- 未定義の modifier 付き Enter（例 `Alt+Enter`）は base keymap にも無いため送信されない。ただしドキュメントが変化するかどうかはプラットフォーム（`prosemirror-keymap` の windows 判定）に依存するので、テストは「送信されない」側で固定する。
- 空白・改行のみの内容は `hasValidEditorContent` を満たさず送信されない。
- 送信ボタン文言は `ToolbarOptions.enterText`（編集モードでは「編集」/「再試行」）で上書きされる。`ToolbarOptions.hideUseCodebase` は現行の描画では消費されていない（`ContinueInputBox` が設定し memo 比較が参照するだけ）。
- 編集モードでは `Esc` で編集終了、`Mod-Backspace` は生成中は無効化（テキストを消さない）という既存のガードは変更していない。
