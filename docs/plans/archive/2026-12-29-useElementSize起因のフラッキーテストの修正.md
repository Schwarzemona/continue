---
name: useElementSize起因のフラッキーテストの修正
copyright: © 2026 Schwarzemona All rights reserved.
---

# useElementSize起因のフラッキーテストの修正

## テーマの目的

Chat.test.tsx でまれに発生する "ReferenceError: window is not defined" (フラッキーテスト) を恒久修正する。

## テーマのコンテキスト

- スタブ: `gui/src/components/find/useElementSize.ts` の `debouncedSetSize` 内の `setTimeout` が、テストの jsdom 破棄後に発火し、`setSize` が `window` を参照して例外となる。
- スタックトレース: `resolveUpdatePriority` → `dispatchSetState` → `useElementSize.ts:31` の `setSize` → `Timeout._onTimeout`。

## テーマの作業計画

- [x] useElementSize.ts のデバウンス処理をリファクタリングし、クリーンアップで setTimeout を確実に解除する
- [x] 未使用の戻り値(デッドコード)を除去する
- [x] tsc / lint / 関連テストを実行して検証する

## テーマでの問題

- Chat.test.tsx でまれに "ReferenceError: window is not defined" が発生。`useElementSize` の `debouncedSetSize` が生成する `setTimeout` のクリーンアップ関数が戻り値として返されるだけで誰も呼んでおらず、テスト後の jsdom 破棄後にタイマーが発火して `setSize` が `window` を参照していた。

## 問題に対し試行したこと

- `debouncedSetSize` を廃止し、タイマーIDを effect のクロージャで保持。unmount 時のクリーンアップで `clearTimeout` するように変更。
- 効果検証: `npm run tsc:check`・`npm run lint` はエラーなし。`Chat.test.tsx` を計5回実行し全パス、例外の再出なし。

## このテーマで分かった情報

- `renderWithProviders` は RTL の自動 cleanup で afterEach に unmount されるため、effect のクリーンアップ内でタイマーを解除すれば jsdom 破後の setState は防げる。
- フォーク側の `setupMocks()` の ResizeObserver スタブは callback を保持しないため、イベント由来の更新はテストでは発火しない(初回 `updateSize()` のみが原因)。

## このテーマで新しく決めたこと

- React フック内のデバウンス用タイマーは、effect のクリーンアップで解除できる形で保持すること(戻り値として返すだけのパターンは禁止)。
