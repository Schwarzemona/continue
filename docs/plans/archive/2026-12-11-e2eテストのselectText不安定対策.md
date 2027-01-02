---
name: e2eテストのselectText不安定対策
copyright: © 2026 Schwarzemona All rights reserved.
---

# e2eテストのselectText不安定対策

## テーマの目的

VS Code拡張のe2eテスト「Edit Test」で `beforeEach` フックが時折失敗する問題の緩和。前段（リトライヘルパー追加、コミット db9450a34）でも失敗が再発したため、第二段の対策を行う。

## テーマのコンテキスト

- 第一段対策（`TestUtils.selectTextWithRetry`: `focus()`＋`selectText` のリトライ）導入後も失敗が継続。
- 今回の失敗は `selectTextWithRetry` のリトライ全体（15秒）が使い尽くされたもの。`waitForSuccess` が根本エラーを握りつぶすため、どのステップ（focus / selectText / テキスト検索）の失敗か不明。
- 仮説: `focus()` は VS Code 内部フォーカス（`focused` クラス）を見るため成功しても、DOM の `activeElement` が webview に留まっていると、driver actions のキー送信（Shift+右矢印、Ctrl+Shift+P）が行き場を失い続ける。

## テーマの作業計画

1. `waitForSuccess` が最後の根本エラーを例外メッセージに含めるようにし、次の失敗で原因ステップを特定可能にする。
2. `selectTextWithRetry` を強化: 毎回エディタコンテナの実クリックで DOM/VS Code 両フォーカスを確定 → `focus()` → `selectText` → 選択DOM(`getSelection`)の実在検証。
3. 型チェック・Prettier・`e2e:compile` で検証。
4. ユーザーによる e2e 再実行で効果を確認する（本テーマ時点では未実施。次の失敗時は `Last error` で原因を特定できる）。

## 完了記録（2026-12-11）

- 第一段: `db9450a34` test(vscode-e2e): retry selectText with refocus to fix flake
- 第二段: `5cec7045c` test(vscode-e2e): harden selectTextWithRetry focus handling
- 効果の最終確認は今後の e2e 実行に委ねる。失敗時は `Last error:` で原因ステップが分かる。

## テーマでの問題

- 第一段の `focus()` のみでは、DOM activeElement と VS Code 内部フォーカスのズレを解消しきれない可能性。
- `waitForSuccess` のエラーメッセージから根本原因が消えるため、flaky 解析が遅れる。

## 問題に対し試行したこと

- 実クリック（`editor.click()`）は `clearText` が採用済みの確実なフォーカス転送手法。毎回クリックしてから選択する形にした（クリックでカーソルは動くが `selectText` がカーソルを再設定するため無害）。
- 選択検証は `getSelection()`（DOM 照会のみ、clipboard 非依存）で軽量に。

## このテーマで分かった情報

- `TextEditor.focus()`（フォーク版page-objects）は `focused` クラス＝VS Code 内部フォーカスしか見ない。W3C のキー送信は DOM `activeElement` 宛なので、両者がズレているとキーが黙って失われる。
- `waitForSuccess` の失敗メッセージは `locatorFn` のソース文字列のみで、実際の例外内容は含まれていなかった（改善済み）。

## このテーマで新しく決めたこと

- フォーカス依存の e2e 操作のリトライは「実クリックで DOM/内部フォーカスを確定してから実行」を基本形とする。
- `waitForSuccess` は最後の根本エラーをメッセージへ必ず添える。
