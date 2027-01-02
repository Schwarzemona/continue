---
name: styled-componentsのgrowやshrinkは不正CSSで無言無視される
copyright: © 2026 Schwarzemona All rights reserved.
---

# styled-componentsのgrowやshrinkは不正CSSで無言無視される

Tailwindのshorthandクラス(`shrink-0`、`grow-*`)とCSSプロパティ名を混同すると事故になる。CSSのプロパティは `flex-shrink` / `flex-grow` であり、`shrink:` や `grow:` という名前は無効なためブラウザが**エラーなく黙って無視**する。styled-componentsのテンプレートリテラル内で書いても同様に、ビルドもlintも通ってしまい、レイアウトだけが期待と違う状態になる。

フォークコミット `877b54fed`(Tailwindリファクタ)で `TabBar.tsx` の `flex-shrink: 0; flex-grow: 0;` / `flex-grow: 1;` が `shrink` / `grow` に誤変換され、`42e31c02f` で修正した。

調査の勘所: 「flex系の指定が効いていないように見える」なら、生成CSSではなくソースのプロパティ名自体を疑う。Tailwind移行リファクタのdiffで `flex-` プレフィックスの削除がないか確認する。
