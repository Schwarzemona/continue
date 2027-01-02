---
name: testing-libraryの同一it内複数renderはunmountが要る
copyright: © 2026 Schwarzemona All rights reserved.
---

# testing-libraryの同一it内複数renderはunmountが要る

## 事実

- `@testing-library/react` の自動 cleanup は `afterEach` に登録される。つまり掃除の単位は `it` であり
  `render` の直後ではない
- 同一 `it` 内で複数回 `render` すると body に要素が累積し、`screen.getByTestId(...)` は
  `TestingLibraryElementError: Found multiple elements by: [data-testid="..."]` で失敗する
- gui の vitest 設定では `it` をまたぐ残留は起きなかった(2026-12-26 実測、`RunTerminalCommand.test.tsx` は
  各 `it` で同じ testid を引けている)

## 対処

- `const { container, unmount } = render(<X />);` として描画後 `unmount()` を呼び、テキストは先に取得する
- 複数描画を比較したい場合は `it` を分割する、または `queryAllByTestId` を使う
- `screen` ではなく `container.querySelector(...)` を使えば `it` 間の残留の影響は受けない

## 検証

- `gui/src/pages/gui/ToolCallDiv/ToolCallStatusMessage.test.tsx` の 3 状態を 1 つの `it` で検証するケースが
  当初このエラーで失敗し、`unmount()` 追加で解消した
