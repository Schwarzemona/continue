---
name: FeedbackDialog機能の削除
copyright: © 2026 Schwarzemona All rights reserved.
---

# FeedbackDialog機能の削除

## テーマの目的

GUIに表示されるフィードバック依頼ダイアログと、その表示トリガーを削除する。

## テーマのコンテキスト

- `gui/src/components/dialogs/FeedbackDialog.tsx` は、メイン入力送信回数が localStorage の `mainTextEntryCounter` により 300 に到達した送信で表示される。
- 実際のお名前やメールアドレスは送信・保存されず、礼文ダイアログを表示するだけのモック実装である。
- 削除対象はコンポーネント本体と `Chat.tsx` 内の import、送信カウント、ダイアログ表示処理。

## テーマの作業計画

1. `FeedbackDialog` の参照箇所を調査する。
2. `Chat.tsx` から import と表示トリガーを削除する。
3. 不要になった `FeedbackDialog.tsx` を削除する。
4. GUI の型チェックまたはエラー確認を行う。

## テーマの完了した作業

- `gui/src/components/dialogs/FeedbackDialog.tsx` を削除した。
- `gui/src/pages/gui/Chat.tsx` から `FeedbackDialog` の import と、`mainTextEntryCounter` による表示トリガーを削除した。
- `gui/src/util/localStorage.ts` から `mainTextEntryCounter` の型定義を削除した。
- `gui` の `tsc:check` と `prettier --check` を実行し、エラーがないことを確認した。

## テーマでの問題

- なし

## 問題に対し試行したこと

- なし

## このテーマで分かった情報(ナレッジ候補)

- `FeedbackDialog` は `mainTextEntryCounter` が 300 の状態で送信されたときにのみ表示される。
- フォーム送信は `preventDefault` のあと礼文を表示するだけで、ネットワーク送信は行わない。

## このテーマで新しく決めたこと(ADR候補)

- なし

## テーマの完了

- 完了日: 2026-12-13
- コミット: `fdb3cd3c5`
- ナレッジ: `.continue/knowledge/2026-12-13-FeedbackDialogの表示条件と送信仕様.md`
