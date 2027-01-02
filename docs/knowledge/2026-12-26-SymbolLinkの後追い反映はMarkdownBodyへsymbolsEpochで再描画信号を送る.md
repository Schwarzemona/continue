---
name: SymbolLinkの後追い反映はMarkdownBodyへsymbolsEpochで再描画信号を送る
copyright: © 2026 Schwarzemona All rights reserved.
---

# SymbolLinkの後追い反映はMarkdownBodyへsymbolsEpochで再描画信号を送る

## 問題

- シンボルは非同期取得（`context/getSymbolsForFiles`）で後から届くため、memo された
  Markdown 本文（`MarkdownBody`）は props（source/components）が変わらない限り再評価されず、
  既存メッセージのリンクが永久に古いプール参照のまま据え置かれる（memo の壁）。
- 加えてプール参照を `useUpdatingRef`（effect で更新）経由にすると、同期読みする
  `code` コンポーネントに対して**1 render 遅れ**、epoch 由来の再描画でも古い値を読む。

## 解決（本フォークの確定解）

- `MarkdownBody` の memo props に `symbolsEpoch`（= `state.session.symbols` の同一性そのもの）
  を追加。Immer が新オブジェクトを生成する度に関係する全メッセージが再評価され、
  後から届いたシンボルでリンクが**後追い反映**される。
- `pastFileInfoRef` は `useUpdatingRef` をやめ、**render 中代入**
  （`ref.current = pastFileInfo`）に切り替え、epoch 再描画と「同一 render」のプール読取を保証。
- テスト形状: シンボル無しで render → `code.text-link` 無し → `updateFileSymbols` dispatch →
  `code.text-link` 出現、が memo 壁の回帰検出になる（`toolFilenameLink.test.tsx`）。

## 一般化

- 非同期データで memo 化されたサブツリーの出力を変えたい場合、「入力 source を変える」か
  「epoch のような同一性シグナルを memo props に足す」の二択。後者は描画コストを
  データ更新時のみに限定できる。
