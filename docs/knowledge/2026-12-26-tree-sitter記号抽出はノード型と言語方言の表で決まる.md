---
name: tree-sitter記号抽出はノード型と言語方言の表で決まる
copyright: © 2026 Schwarzemona All rights reserved.
---

# tree-sitter記号抽出はノード型と言語方言の表で決まる

## 事実（`core/util/treeSitter.ts` の `getSymbolsForFile`）

- 抽出対象は `GET_SYMBOLS_FOR_NODE_TYPES` のノード型リストが全てを決める。ノード型は
  言語ごとに違うため、リストの1言語欠落は「その言語の全シンボル消失」になる。
  - JS/TS/Lua/Go: `function_declaration`（**JS/TS のトップレベル関数**）
  - JS 関数式: `function` / `generator_function`
  - `export const foo = () => {}`: `lexical_declaration`（子 `variable_declarator` に
    `arrow_function` を持つものだけ。`const x = 1` は除外）
  - Python: `function_definition`、Rust: `function_item` — **これらは JS/TS には出ない**
    （上流のリストを鵜呑みにすると JS/TS 関数が全抜きだった）
- 名前ノードの方言: クラス名 child が **JS 文法は `identifier`、TypeScript 文法は
  `type_identifier`**。名前走査に `type_identifier` を含まないと TS/TSX のクラスが
  一度も抽出されない。JSX メンバ等は `property_identifier`。
- `lexical_declaration` の名は declarator 側の `identifier`/`type_identifier`/
  `property_identifier` から取る（宣言ノード自身に identifier 子はない）。

## 検証方法

- 実 wasm での回帰テスト `core/util/treeSitter.vitest.ts`（JS: class+method、JS:
  function_declaration、TS: export function + export class の3件）。
  「修正前に失敗を実証してから修正する」流れで抽出バグを確定できる。
- 拡張ホスト側の実動作検証は vsix 内バンドル直接 probe（別知識）を使う。
