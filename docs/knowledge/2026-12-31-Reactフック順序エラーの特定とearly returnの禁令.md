---
name: Reactフック順序エラーの特定とearly returnの禁令
copyright: © 2026 Schwarzemona All rights reserved.
---

# Reactフック順序エラーの特定とearly returnの禁令

## 症状

`Rendered more hooks than during the previous render` や
`change in the order of Hooks` というエラー。コンポーネント名が難読化
されていてもスタックtraceには出ない。

## 犯人の特定方法

React が出力する「Previous render / Next render」比較表を使う。
差分になった行（例: `10. undefined → useMemo`）がそのまま手がかり。

1. 差分インデックスのフック種別（例: useMemo）を grep で検索
2. フック一覧の上位 N 個（例: useState×2, useEffect, useInput 系）と
   一致するコンポーネントを絞り込む
3. 該当コンポーネントの中で、そのフックが early return の後ろに
   置かれていないか確認する

## 原則

- フック（useMemo / useCallback / useEffect など）は常に
  loading / error などの early return より前に置くこと。
- ローディング中だけスキップされるフックがあると、初回は N 個、
  完了後は N+1 個となり必ず順序ズレで落ちる。

## テスト方法

ink-testing-library の `rerender` を使い、loading=true →
loading=false の遷移を同じツリーで再現するリグレッションテストが有効
（例: `extensions/cli/src/ui/Selector.test.tsx`）。

## 実際の事例

- CLI の `/model` 選択時、`extensions/cli/src/ui/Selector.tsx` で
  `useMemo` が `if (loading)` / `if (error)` の early return の後ろに
  あり、モデル読み込み完了時にクラッシュしていた（2026-12-31 修正、
  commit 78b46259f）。
