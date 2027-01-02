---
name: ADR-078 会話入力の送信キーはui.enterToSendで切り替える
copyright: © 2026 Schwarzemona All rights reserved.
---

# 078 - 会話入力の送信キーはui.enterToSendで切り替える

## 状態

受理済み(2026-12-22)。ADR-075を部分的に置き換え(075の反転送信廃止・Mod-Enter送信・ドロップダウンガードは継続有効)

※ ADR-077(Claude形式グローバルスキル)と番号が重複していたため、2026-12-22 の再レビューで 078 へ再番号付けした。

## 背景

ADR-075で `Enter`=改行 / `Mod-Enter`=送信 に固定したが、「Enterで送信したい」という操作感の要求がある。
既定動作を変えずに、ユーザーが送信キーを選べるようにする必要がある。

## 決定

`gui/src/components/mainInput/TipTapEditor/utils/editorConfig.ts` の `Paragraph` ショートカットに、
sharedConfig設定 `ui.enterToSend`(既定 `false`)による切り替えを追加する。

1. オフ時(既定): `Enter`=改行、`Mod-Enter`=送信(ADR-075のまま)。
2. オン時: `Enter`=送信(`noContext: !useActiveFile`)、`Shift-Enter`=改行、`Mod-Enter`も送信維持。
3. `@` / `/` ドロップダウン開閉中のガード(`inDropdownRef`)は両モードで共通。
4. 入力ツールバーの案内は設定に連動: オフ時「⏎ 改行 / Ctrl+⏎ 送信」、オン時「⇧ + ⏎ 改行 / ⏎ 送信」。
5. 設定の追加はsharedConfig三箇所配線(`ContinueUIConfig`型、`sharedConfigSchema`+マッピング、`UserSettingsSection`トグル)。
6. 挙動は `ChatInputKeyboard.test.tsx`(既定5件+オン時3件)で固定する。

## 影響

- プラス: 既定はADR-075を維持しつつ、Enter送信の操作感を選ぶことができる。`Mod-Enter` は常に送信で
  案内ロジックが単純。設定はwebview設定画面から即時反映(キーバインドはref経由で参照)。
- マイナス: キー割り当てが2通りのため、上流取り込み時の再適用・テストは両モードを考慮する必要がある。
  オン時は `Enter` が入力履歴や候補確定と隣り合わせになり誤送信の余地が増える(ドロップダウンガードで一部緩和)。
