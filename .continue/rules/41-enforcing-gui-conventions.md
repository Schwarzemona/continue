---
name: 41-enforcing-gui-conventions
globs:
  - "**/gui/**/*.{ts,tsx,css}"
description: gui/ 配下の React・TSX・CSS・styled-components を編集するときの決まり事。
alwaysApply: false
---

# 41-enforcing-gui-conventions

## 画面サイズへの適応性

- 異なる画面サイズへの適応性を高めるため、`px` ではなく `rem` CSS 単位を使用する

## 外部リンクを開く

- GUI コンポーネントに外部リンクを開く機能を追加するときは、`useContext(IdeMessengerContext)` から取得した `ideMessenger` を使用して `ideMessenger.post("openUrl", url)` を使用する
- `window.open` などの直接オープンは使わない

## core の直接 import 回避

- `gui` から `core` の TS ソースを直接 import しない。Vite の GUI バンドルへ実行時コードが取り込まれるため、実行時コードを含む module の import は避ける
- 型定義（`core/protocol` ほか）の import に限定し、共有実装は `packages/` 配下のライブラリ経由で参照する
