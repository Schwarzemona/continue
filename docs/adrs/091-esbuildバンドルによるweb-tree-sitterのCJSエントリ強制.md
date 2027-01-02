---
name: 091 - esbuild bundling forces web-tree-sitter to its CJS entry
copyright: © 2026 Schwarzemona All rights reserved.
---

# 091 - esbuild bundling forces web-tree-sitter to its CJS entry

## 状態

受理済み（2026-12-26）

## 背景

web-tree-sitter 0.27 の ESM エントリは node 分岐で `await import("module")` と
`var require = createRequire(...)` を同一関数内に持つ。esbuild の
`supported.dynamic-import:false` が `import("module")` を `require("module")` に翻訳すると、
`var require` の巻き上げ self-shadow により翻訳後の `require` が `undefined` となり、
拡張ホストのバンドルで `Parser.init()` が毎回失敗する。tree-sitter によるシンボル抽出は
全ファイル無言で空となり、`core` の node テスト（esbuild を通らない）は成功するため、
「テスト緑・実機で 0 シンボル」が長期化した。

## 決定

- `extensions/vscode/scripts/esbuild.js` に onResolve プラグイン
  `web-tree-sitter-cjs-entry` を常設し、`web-tree-sitter` を **CJS エントリ
  （`web-tree-sitter.cjs`）へ強制解決する**。CJS 版はこの危険パターンを持たない。
- 起動時 wasm（`web-tree-sitter.wasm`）と言語パーサ wasm（`tree-sitter-wasms/`）は
  esbuild 工程 `copyTreeSitterArtifacts()` と prepackage 工程の両方でバンドル隣接（`out/`）へ
  配置する（旧 `core/vendor/tree-sitter.wasm` 経路は廃止）。
- `core/util/treeSitter.ts` は `locateFile` で起動時 wasm の絶対パスを明示する。

## 影響

- プラス: 拡張ホストでシンボル抽出が動作。dev ビルド（esbuild のみ）も wasm 完結で動作。
  ライブラリアップグレードで同名の地雷が再発しても CJS 強制が吸収する。
- マイナス: esbuild 固有の特殊解決が増える（設定を見ないと分かりにくい）。web-tree-sitter /
  tree-sitter-wasms の更新時は ABI 照合（`LANGUAGE_VERSION`/`MIN_COMPATIBLE_VERSION`）と
  セットでの再検証（`core/util/treeSitter.vitest.ts`、リンク描画テスト、vsix probe）が必須。
