---
name: web-tree-sitterのESMエントリはesbuildでvar-require-shadowしCJS強制が必要
copyright: © 2026 Schwarzemona All rights reserved.
---

# web-tree-sitterのESMエントリはesbuildでvar-require-shadowしCJS強制が必要

## 事実

- web-tree-sitter 0.27 の ESM エントリ（`web-tree-sitter.js`）の node 分岐は
  `const { createRequire } = await import("module"); var require = createRequire(import.meta.url);`
  という構造を持つ。
- esbuild の `supported: { "dynamic-import": false }` は `import("module")` を
  `require("module")` に翻訳するが、同一関数内の後続 `var require` が巻き上げ（hoisting）で
  `require` を self-shadow するため、翻訳された `require("module")` は `undefined` を読み
  `TypeError: require is not a function` となる。
- 結果、拡張ホストのバンドルでは `Parser.init()` が毎回失敗し、tree-sitter による
  シンボル抽出が**全ファイル無言で空**になる（catch 内のログのみ）。
- core の node テスト（vitest）は esbuild を通らないため成功する。テスト緑・実機 0 の
  典型例。

## 対処（本フォークの確定解）

- `extensions/vscode/scripts/esbuild.js` の onResolve プラグイン `web-tree-sitter-cjs-entry`
  で `web-tree-sitter` を **CJS エントリ（web-tree-sitter.cjs）に強制解決**する。
  CJS 版は `require("fs")` 直参照でこのパターンを持たない。
- 補助として core `util/treeSitter.ts` の `initParser()` が `locateFile` で起動時 wasm
  （`web-tree-sitter.wasm`）の絶対パスを明示する（prod は `__dirname` 隣接、test は cwd 基準）。

## 併せて必要な wasm 配置規約

- 0.27 の起動時 wasm は **`web-tree-sitter.wasm`**（0.24 系時代の `tree-sitter.wasm` とは別名）。
  バンドル隣接（拡張では `out/`）に置く。コピーは esbuild 側 `copyTreeSitterArtifacts()` と
  prepackage/utils 側の両方が担う（`core/vendor/tree-sitter.wasm` は旧名で不正）。
- 起動時 wasm と各言語パーサ wasm（`out/tree-sitter-wasms/`）は ABI 照合
  （`LANGUAGE_VERSION`/`MIN_COMPATIBLE_VERSION`）で結ばれており、runtime と wasms
  （`@s-h-a-d-o-w/tree-sitter-wasms`）の更新はセット検証が必須。
