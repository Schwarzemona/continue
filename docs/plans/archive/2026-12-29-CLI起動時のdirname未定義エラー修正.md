---
name: CLI起動時のdirname未定義エラー修正
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLI起動時のdirname未定義エラー修正

## テーマの目的

`node extensions/cli/dist/cn.js` が起動時に `ReferenceError: __dirname is not defined` でクラッシュする問題を修正し、Continue CLI を起動可能にする。

## テーマのコンテキスト

- CLI は `extensions/cli/build.mjs` で esbuild により `format: "esm"` の自己完結バンドル（`dist/index.js`）としてビルドされる。
- `core/llm/asyncEncoder.ts` の `workerCodeFilePath()` が `__dirname` を参照しており、`core/llm/countTokens.ts` のモジュールスコープで `const llamaAsyncEncoder = new LlamaAsyncEncoder();` が実行されるため、import 時点で参照エラーとなる。
- `build.mjs` の banner は `require` のみを ESM 向けに注入しており、`__dirname` / `__filename` の shim が無い。
- トークナイザ worker ファイル（`core/llm/llamaTokenizerWorkerPool.mjs`、`core/llm/tiktokenWorkerPool.mjs`）は `dist/` へ出力されておらず、仮に `__dirname` を解決しても worker 起動に失敗する見込み（`workerpool`/`js-tiktoken` は `core/node_modules` にのみ存在）。

## テーマの作業計画

- [x] 原因確認（`__dirname` 参照箇所と worker ファイル出力の有無）
- [x] `extensions/cli/build.mjs` に ESM 向け `__filename`/`__dirname` banner shim を追加
- [x] `extensions/cli/build.mjs` で worker ファイルを esbuild でバンドルして `dist/` へ出力
- [x] ビルドし直し、CLI が起動することを確認
- [x] worker pool 経由のトークン化が実際に動作することを確認
- [x] 関連テスト（CLI の vitest / smoke test）を実行

## テーマでの問題

1. `core/llm/asyncEncoder.ts` の `workerCodeFilePath()` が `__dirname` を使うが、CLI は `format: "esm"` でバンドルされるため `__dirname` が存在せず、`core/llm/countTokens.ts` のモジュールスコープで `new LlamaAsyncEncoder()` が実行される import 時点で `ReferenceError` となっていた。
2. 仮に `__dirname` を解決しても、`dist/` に worker ファイルが出力されていなかった。さらに素の `.mjs` をコピーするだけでは、worker 側が `workerpool` / `js-tiktoken` を解決できない（これらは `core/node_modules` にのみ存在し、`extensions/cli/dist` から辿る node_modules チェーン上に無い）。
3. esbuild の `outExtension` は `outfile` と併用すると無視され、`.mjs` 入口は既定で `.js` へリネームされる。`asyncEncoder.ts` は `.mjs` 名で探すため、`outfile` に直接 `.mjs` を指定する必要があった。

## 問題に対し試行したこと

- `build.mjs` の banner を拡張し、`createRequire` に加え `fileURLToPath(import.meta.url)` から `__filename` / `__dirname` を定義する shim を追加（esbuild の `shims: true` は既存の `require` 宣言と衝突するため不使用）。
- worker 2 ファイルを esbuild で個別にバンドル（`bundle: true`, `format: "esm"`, `platform: "node"`）し `dist/llamaTokenizerWorkerPool.mjs` / `dist/tiktokenWorkerPool.mjs` へ出力。最初は `outdir` + `entryNames: "[name]"` を試みたが `.js` 出力になったため、`outfile: "dist/<name>.mjs"` の個別ビルドループへ変更。
- 回帰防止として `smoke-test.mjs` に Test 11（worker が `dist/` に在り bare import を含まない＝自己完結）と Test 12（`workerpool` で実際に `encode` できる）を追加。

## このテーマで分かった情報

- `node extensions/cli/dist/cn.js --version` / `--help` が正常終了し、worker 経由の `encode`/`decode` も動作（llama: 11 tokens、tiktoken: 9 tokens for "hello world 日本語テキスト"）。
- `smoke-test.mjs` の 12 項目すべて成功。バンドル本体は 19.95 MB で smoke test の 20 MB 上限ギリギリ（上限は index.js のみ）。worker 側のバンドルは llama 0.7 MB / tiktoken 5.6 MB。
- `npm test`（vitest、1885 件）は `src/commands/serve.auth.test.ts` の 1 件が `ECONNRESET` で失敗するが、単独実行では 38 件全通過。フル実行時の flaky であり本変更とは無関係。
- core 側の `__dirname` 参照は他 に `core/util/treeSitter.ts` と `core/llm/llms/TransformersJsEmbeddingsProvider.ts` があり、CLI の `dist/` には `tree-sitter-wasms/`・`tree-sitter/` が無いため、shim 追加後は ReferenceError ではなくファイル不在で機能停止する（起動は妨げない）。

## このテーマで新しく決めたこと

- CLI のような ESM バンドルでは CommonJS グローバル（`require`/`__filename`/`__dirname`）の shim を esbuild banner で一元提供する。
- 別プロセスで起動する worker は、素ファイルのコピーではなく esbuild で自己完結バンドルとして `dist/` へ出力する（VS Code 拡張の `copyTokenizers()` のような node_modules 依存のコピー方式は CLI では採用しない）。
