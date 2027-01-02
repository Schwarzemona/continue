---
name: ADR-075 会話入力はMod-Enterで送信しEnterは改行とする
copyright: © 2026 Schwarzemona All rights reserved.
---

# 075 - 会話入力はMod-Enterで送信しEnterは改行とする

## 状態

置き換え済み(2026-12-22、ADR-078により部分的に置き換え。反転送信廃止・Mod-Enter送信経路・ドロップダウンガードはADR-078で継続)

## 背景

上流 Continue の既定では、単独 `Enter` が送信、`Mod-Enter` が「アクティブファイルの同封を反転した送信」、
`Alt-Enter` も同じ反転送信、改行は `Shift-Enter` のみだった。日本語の長い指示を書く際、
文中改行が必要なのに `Enter` が送信を消費するため意図せず送信されてしまう。
また「反転送信」という特殊な送信概念が入力ツールバーに常時案内され、
しかも案内文言（同封しない送信）とクリック時の modifiers が逆という不整合もあった。

## 決定

`gui/src/components/mainInput/TipTapEditor/utils/editorConfig.ts` の `Paragraph` ショートカットについて、

1. `Enter` は改行のみを行う（送信しない）。`Shift-Enter` も従来どおり改行。
2. 送信は `Mod-Enter` と送信ボタンの2経路に限定し、どちらも `noContext: !useActiveFile`
   （= `experimental.defaultContext` の設定どおりに同封）で送信する。
3. 反転送信（`Alt-Enter`）は廃止する。アクティブファイルの同封は設定または `@file` mention でのみ制御する。
4. 入力ツールバーの案内は `⏎ 改行` と `送信(Ctrl/Cmd + ⏎)` のみにし、反転送信は案内しない。
5. `@` / `/` の候補ドロップダウン開閉中は `Enter` / `Mod-Enter` をエディタ側で処理せず `false` を返し、
   候補確定を優先する。
6. 挙動は `gui/src/pages/gui/chat-tests/ChatInputKeyboard.test.tsx`（5件）で固定する。

## 影響

- プラス: 入力途中で改行でき、送信キーが1つに絞られて案内と挙動が一致する。
  反転送信という隠れた概念が消え、`InputToolbar` の modifiers 分岐と
  案内削除で用途を失った `activeKey`（修飾キー押下時の下線）配線も削除できた。
  案内とショートカットの一致をテストで担保できる。
- マイナス: 上流の既定操作感と異なるため、上流取り込み時にこの差し替えを再適用する必要があり、
  既存の習慣・上流ドキュメントの想定と衝突する。`Enter` 送信が使えない分は送信ボタンか `Mod-Enter` に依存する。
  `Mod-Enter` は `LumpToolbar` の「保留中のツールコール承認」とキーを共有しており、保留中は両方が発火しうる（上流からの重複）。
  設定を一時的に反転して送信する手段は無くなった。
