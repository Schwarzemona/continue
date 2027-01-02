---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 105: CLI のトークナイザ worker は esbuild で自己完結バンドルし、ESM バンドルへ CJS グローバル shim を注入する

## 状態

受理済み（2026-12-29）。

## 背景

`node extensions/cli/dist/cn.js` が起動時に `ReferenceError: __dirname is not defined` で即死していた。`core/llm/asyncEncoder.ts` の `workerCodeFilePath()` が CommonJS 前提の `__dirname` を参照し、`core/llm/countTokens.ts` はモジュールスコープで `new LlamaAsyncEncoder()` を実行するため、CLI（`format: "esm"` の単一バンドル）では import 時点で例外となる。

加えて、`asyncEncoder.ts` が `path.join(__dirname, "llamaTokenizerWorkerPool.mjs")` として探す worker ファイルが `dist/` に出力されていなかった。VS Code 拡張は `copyTokenizers()` で素の `.mjs` をコピーし `out/node_modules` へ `workerpool` を同梱しているが、CLI で同じコピー方式を採っても worker 側の `workerpool` / `js-tiktoken` が `core/node_modules` にしか存在せず解決できない。

## 決定

1. **CLI バンドルには esbuild banner で CJS グローバル shim を一律注入する**。`createRequire(import.meta.url)` に加え、`__filename = fileURLToPath(import.meta.url)` と `__dirname = dirname(__filename)` を定義する。esbuild の `shims: true` は `require` も注入するため既存 banner と宣言衝突するので不使用。
2. **別プロセスで起動するトークナイザ worker は、入口ごとに esbuild で個別バンドルし `dist/<name>.mjs` として出力する**（自己完結）。素ファイルのコピー＋node_modules 同梱方式は CLI では採用しない。`.mjs` 拡張子を維持するため `outfile` に直接 `.mjs` を指定する（`outdir` では `.js` へリネームされ、`outExtension` は `outfile` 併用時に無視される）。
3. **回帰は smoke test で固定する**。`dist/` へ worker が存在し bare import を含まないこと（自己完結であること）、および `workerpool` 経由で実際に `encode` できることを検証項目に加える。

## 影響

- プラス: CLI が起動し、トークンカウント（同期・非同期双方）が worker 経由で動作する。`dist/` だけで完結するため配布・`npm link` 環境でも node_modules の所在に依存しない。
- プラス: `__dirname` / `__filename` を使う既存・将来の依存（jsdom 系、native 系の一部）が ESM バンドルで動く土台が揃う。
- マイナス: `dist/` の総量が llama 0.7MB / tiktoken 5.6MB 増加。`dist/index.js` 単体でも約 19.95MB で smoke test の 20MB 上限とほぼ同一水準のため、上限管理が逼迫する。
- マイナス: worker がメインバンドルとは別に `workerpool` を持つため、プール側と worker 側で workerpool のバージョン不一致が起きるとプロトコル非互換のリスクがある（現状は同一 core 由来で解消）。
- マイナス: `core/util/treeSitter.ts` などの他の `__dirname` 参照も `dist/` 基準になるが、`tree-sitter-wasms/` や `tree-sitter/*.scm` は `dist/` に無いため、CLI ではシンボル抽出が「動かないが黙って undefined を返す」状態のまま残る（別途対応が必要）。
