---
name: e2eテストのselectText不安定対策
copyright: © 2026 Schwarzemona All rights reserved.
---

# e2eテストのselectText不安定対策

## テーマの目的

VS Code拡張のe2eテスト「Edit Test」で `beforeEach` フックが時折失敗する（"Text selection did not appear"）問題を緩和し、flakyテストの失敗率を下げる。

## テーマのコンテキスト

- 失敗箇所は `extensions/vscode/e2e/tests/Edit.test.ts` の `beforeEach` 内 `editor.selectText(originalEditorText)`。
- page-objects（フォーク版 `@redhat-developer/page-objects`）の `selectText` は「カーソル設定 → Shift+右矢印×文字数 → 選択DOM待機(2秒)」の順で動作し、選択DOMが現れないと `WaitHelper` が "Text selection did not appear" を投げる。
- `Shift+右矢印` はフォーカス中の要素へ送られるため、GUIトグルや通知クリア直後でエディタにフォーカスが戻りきっていないとキーが行き場を失い、選択がレンダリングされない。これが間欠失敗の原因。

## テーマの作業計画

1. 失敗スタックトレースから失敗箇所とpage-objects内部の実装を特定する。
2. `TestUtils` に再フォーカス＋リトライのヘルパー `selectTextWithRetry` を追加する。
3. `selectText` を使う全箇所（Edit.test.ts、KeyboardShortcuts.test.ts、KeyboardShortcuts.actions.ts）をヘルパーへ置き換える。
4. 型エラー確認、Prettierチェック、`npm run e2e:compile` で検証する。

## テーマでの問題

- 初回の `e2e:compile` 直後、`_output` のコンパイル成果物が古いままだった（フォーマッタのファイル書き込みとコンパイルが競合した可能性）。再コンパイルで解決。

## 問題に対し試行したこと

- `selectText` は再実行しても副作用がない（再検索→カーソル再設定→再選択）ため、`TestUtils.waitForSuccess` でのリトライが安全と判断して採用。
- 失敗の主因がフォーカス欠如であるため、リトライの前に `editor.focus()`（フォーク版page-objectsに既存のAPI、型定義済み）を追加。
- 選択結果の検証（`getSelectedText` 等）は、page-objects側が既に選択DOMとステータスバーの待機を行っており、clipboard依存で逆に不安定なため追加しなかった。

## このテーマで分かった情報

- `extensions/vscode/node_modules/@redhat-developer/page-objects` は本フォークがパッチを当てた版で、`TextEditor.focus()` / `hasFocus()` などの追加APIを持つ（型定義 `TextEditor.d.ts` にも存在）。
- e2eテストのコンパイルは `extensions/vscode` で `npm run e2e:compile`（`tsc -p ./tsconfig.e2e.json`、出力は `e2e/_output`）。テスト実行は `_output` のJSを使うため、ソース編集後はコンパイルが必須。
- `DEFAULT_TIMEOUT`: XS=3s, SM=7.5s, MD=15s, XL=75s（ベースライン15s）。

## このテーマで新しく決めたこと

- フォーカス依存のキー送信を伴うpage-objects操作がflakyな場合、「再フォーカス＋冪等な操作のリトライ」を `TestUtils` のヘルパーとして集約する方針。
