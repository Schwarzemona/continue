---
name: CLIのESMバンドルはCJSグローバルshimとtokenizer workerの別バンドルが必須
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLIのESMバンドルはCJSグローバルshimとtokenizer workerの別バンドルが必須

## 事実

- `extensions/cli/build.mjs` は `format: "esm"` で単一バンドルを生成する。core 側は CommonJS 前提の `__dirname` を使うため、ESM 出力では参照が実行時 `ReferenceError` になる。特に `core/llm/countTokens.ts` はモジュールスコープで `new LlamaAsyncEncoder()` を実行するので、**import 時点で**クラッシュし CLI が一切起動しない。
- 対策は banner での shim 注入（`createRequire` に加え `__filename = fileURLToPath(import.meta.url)`、`__dirname = dirname(__filename)`）。esbuild の `shims: true` は `require` も注入するため、既存 banner の `const require` と宣言衝突する。
- tokenizer worker（`core/llm/llamaTokenizerWorkerPool.mjs` / `tiktokenWorkerPool.mjs`）は `path.join(__dirname, "xxxWorkerPool.mjs")`、つまり **バンドル隣接（`dist/`）** を探すが、`build.mjs` はこれを出力していなかった。素の `.mjs` をコピーしても worker 側は `workerpool` / `js-tiktoken` を解決できない（両者は `core/node_modules` にのみ存在し、`extensions/cli/dist` から辿れる node_modules チェーン上に無い）。
- esbuild の出力拡張子の挙動: `.mjs` 入口は `outdir` 指定時 `.js` へリネームされる。`outExtension` は `outfile` に拡張子が付いていると**無視**される。よって `outfile: "dist/<name>.mjs"` を入口ごとに個別ビルドするのが確実。

## 影響

- `dist/` には `index.js` / `cn.js` の他に `llamaTokenizerWorkerPool.mjs`（0.7MB）・`tiktokenWorkerPool.mjs`（5.6MB）・`xhr-sync-worker.js` が必要。配布時に欠けるとトークンカウント系だけが失敗する。
- `__dirname` shim 導入後、core の他 `__dirname` 参照（`core/util/treeSitter.ts`、`core/llm/llms/TransformersJsEmbeddingsProvider.ts`）は `dist/` 基準で解決される。CLI の `dist/` には `tree-sitter-wasms/`・`tree-sitter/*.scm` が無いため、ReferenceError ではなく「ファイル不在で機能しない（tree-sitter は `fs.existsSync` により undefined 返却）」に変わる。
- `dist/index.js` は約 19.95MB で、`smoke-test.mjs` の 20MB 上限とほぼ同一水準。上限超過時は smoke test 側の数値更新が必要。

## 関連

- ADR 105「CLI の tokenizer worker は esbuild で自己完結バンドルし ESM バンドルへ CJS グローバル shim を注入する」
- テーマ `2026-12-29-CLI起動時のdirname未定義エラー修正`
