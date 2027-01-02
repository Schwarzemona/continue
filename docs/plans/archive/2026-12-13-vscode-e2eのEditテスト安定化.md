---
name: vscode-e2eのEditテスト安定化
copyright: © 2026 Schwarzemona All rights reserved.
---

# vscode-e2eのEditテスト安定化

## テーマの目的

`Edit Test` の `beforeEach` で発生する `selectText` 失敗と 75 秒タイムアウトを安定化させる。

## テーマのコンテキスト

- 失敗例:
  - `TestUtils.selectTextWithRetry` が `Text selection did not appear` で失敗する。
  - `beforeEach` が 75 秒でタイムアウトする。
- 既存の `selectTextWithRetry` は `editor.click()` → `editor.focus()` → `editor.selectText()` をリトライしていたが、`selectText` は `Shift+右矢印` を多用するためフォーカス依存で不安定だった。
- `EditActions.invokeEditShortcut` は driver actions を `await` していなかった。
- `Edit.test.ts` の `beforeEach` では `waitForSuccess` が例外を投げない `return editorText.includes(llmResponse)` を使っており、応答待ちとして機能していなかった。

## テーマの作業計画

1. `TestUtils.selectTextWithRetry` を、実クリック・フォーカス確認後に `Ctrl+A` で選択する方式へ変更する。
2. `EditActions.invokeEditShortcut` を `editor.focus()` 後に `continue.focusEdit` コマンドで実行し、`await` を欠落させない。
3. `Edit.test.ts` の `beforeEach` を、テキスト設定・選択・編集起動・入力欄表示・応答表示の各段階で明示的に待つ形へ整理する。
4. `e2e:compile` と Prettier で検証する。

## テーマでの問題

- `selectText` 由来の失敗はフォーカス系統のズレが原因になりやすい。
- `beforeEach` は複数ステップの集合であるため、1 つのステップが 15 秒を消費すると全体タイムアウトに直結する。
- `waitForSuccess` は例外を投げない戻り値では成功とみなすため、条件待ちとして誤用していた。

## 問題に対し試行したこと

- 対象テキストのみをエディタに置く前提で、`selectText` より単発の `Ctrl+A` を主経路にした。
- `Ctrl+A` が失敗した場合だけ `selectText` へフォールバックした。
- 編集起動はキーバインドではなくコマンド ID `continue.focusEdit` を使用した。
- GUI 入力欄の表示確認と、エディタ応答の `expect` による明示的な待機を追加した。
- `beforeEach` のモチャタイムアウトを `XXL` に引き上げた。

## このテーマで分かった情報

- `TextEditor.selectText` は内部で `Shift+右矢印` を文字数分送るため、フォーカスが不安定な状況では最も壊れやすい。
- `continue.focusEdit` は GUI をフォーカスし、現在の選択を編集モードに投入するため、キーバインドより確実な入口になる。
- `TestUtils.waitForSuccess` の成功判定は例外の有無であり、真偽値の戻り値では条件待ちにならない。

## このテーマで新しく決めたこと

- e2e で「エディタ内の全選択」が必要な場合は、まず `Ctrl+A` を使う。
- `continue.focusEdit` のような明示的なコマンド ID を e2e の編集起動に優先使用する。
- `beforeEach` 内の待ち時間はステップごとに短いタイムアウトへ分割し、全体タイムアウトは `XXL` を使う。

## 完了記録（2026-12-13）

- コミット: `323ab59fb test(vscode-e2e): stabilize Edit test beforeEach`
- 対象ファイル:
  - `extensions/vscode/e2e/TestUtils.ts`
  - `extensions/vscode/e2e/actions/Edit.actions.ts`
  - `extensions/vscode/e2e/actions/GUI.actions.ts`
  - `extensions/vscode/e2e/tests/Edit.test.ts`
- 検証:
  - `extensions/vscode` で `npm run e2e:compile` 成功
  - 変更ファイルの Prettier チェック成功
  - 変更ファイルの型エラーチェックでエラーなし
- ナレッジ更新:
  - 既存: `.continue/knowledge/2026-12-08-vscode-e2eのselectTextはフォーカス依存でflaky.md`
  - 新規: `.continue/knowledge/2026-12-13-waitForSuccessは例外のみで成功判定する.md`
- ADR追加:
  - `.continue/adrs/060-e2e-edit-test-stabilization-command-and-select-all.md`
