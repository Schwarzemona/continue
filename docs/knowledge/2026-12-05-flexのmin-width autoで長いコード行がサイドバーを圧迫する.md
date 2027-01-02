---
name: flexのmin-width autoで長いコード行がサイドバーを圧迫する
copyright: © 2026 Schwarzemona All rights reserved.
---

# flexのmin-width autoで長いコード行がサイドバーを圧迫する

## 事実

- flex アイテムの既定 `min-width: auto` は、子孫の **min-content 幅**（折り返さない長いコード行など）を伝播させる。結果、伸びてはいけない `aside`（履歴サイドバー）が shrink され、`main` 側の長い行に窓幅を圧迫される
- フォーク修正（`gui/src/pages/gui/index.tsx`）:

```tsx
<aside className="... min-h-0 w-72 shrink-0 overflow-y-auto ...">
  <History />
</aside>
<main className="... flex min-h-0 min-w-0 flex-1 flex-col">
  <Chat />
</main>
```

- 伸縮したがらない側（サイドバー）に `shrink-0`、伸縮する側（コンテンツ）に `min-w-0` の対で指定するのが定石。片方だけでは長い content の伝播を止めきれないことがある

## 手順・パターン

- 「横スクロールする長い内容がある列」を flex で組むときは、列コンテナに `min-w-0`（縦 flex なら `min-h-0`）を必ず入れる。GUI 全体で `min-h-0` は既に徹底されているが、横方向の `min-w-0` が漏れやすい
- Tailwind クラスの追加時は Prettier のクラス順整列（`prettier-plugin-tailwindcss`）に従い、後で `npx prettier --write` ではなく format に任せる

関連: テーマ `archive/2026-12-05-GUI違和感解消.md`（#10）、ナレッジ `2026-11-24-prettier-tailwind-class-order-ci-mismatch.md`
