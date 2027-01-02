---
name: GUIフックのデバウンスtimerはeffectのcleanupで解除しないとflakyテストになる
copyright: © 2026 Schwarzemona All rights reserved.
---

# GUIフックのデバウンスtimerはeffectのcleanupで解除しないとflakyテストになる

## 事実

- カスタムフック内で `setTimeout` を生成し、その解除関数を「戻り値として返すだけ」で呼び出す側がいないと、
  タイマーはテスト終了後も Node のタイマーとして生き残る
- jsdom の環境破棄は test ファイル完了時に走るため、生き残ったタイマーが後から `setState` を発火させ
  `react-dom` の `resolveUpdatePriority` が `window` を参照できず
  `ReferenceError: window is not defined` の Uncaught Exception となる(2026-12-29 実測、`Chat.test.tsx` でまれに発生)
- 原因箇所はテストファイル自身ではない。スタックトレースの `useElementSize.ts` 側が真犯人である

## 対処

- デバウンス用タイマーは effect のクロージャ(または ref)で保持し、effect のクリーンアップ内で `clearTimeout` する
- RTL の自動 cleanup が `afterEach` で unmount を行うため、クリーンアップ内の解除で jsdom 破棄後の `setState` は防げる
- 連打対策として「次回デバウンス前に前回の `clearTimeout`」も同時に入れると、滞留中のタイマー重複も解消できる

## 検証

- `gui/src/components/find/useElementSize.ts` の `debouncedSetSize` は解除関数を返すだけで誰も呼んでいないデッドコードだった。
  処理を effect 内に統合しクリーンアップで解除する形へ変更後、`Chat.test.tsx` を 5 回連続実行して例外の再発なしを確認
