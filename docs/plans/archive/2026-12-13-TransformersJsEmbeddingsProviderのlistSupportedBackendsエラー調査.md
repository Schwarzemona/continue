---
name: TransformersJsEmbeddingsProviderのlistSupportedBackendsエラー調査
copyright: © 2026 Schwarzemona All rights reserved.
---

# TransformersJsEmbeddingsProviderのlistSupportedBackendsエラー調査

## テーマの目的

コードベースインデックスで発生する以下エラーの原因を特定する。

```text
Embedding: Failed to generate embeddings for ... with provider: _TransformersJsEmbeddingsProvider::all-MiniLM-L6-v2::500: TypeError: (0 , backend_2.listSupportedBackends) is not a function
```

## テーマのコンテキスト

- 組み込みEmbedding providerは `TransformersJsEmbeddingsProvider`
- 使用モデルは `all-MiniLM-L6-v2`
- VS Code拡張のバンドル済み `out/extension.js` に `onnxruntime-node` が取り込まれている
- `core/package.json` は `onnxruntime-node@1.31.1` を参照

## テーマの作業計画

1. エラーメッセージの発生源を特定する
2. `listSupportedBackends` の参照経路を追跡する
3. バンドル済みJSとnative bindingの関係を調査する
4. 原因を報告する

## テーマでの問題

- `backend_2.listSupportedBackends` が関数でないためEmbedding生成が失敗する
- `@huggingface/transformers` への vendor 置き換え後、VS Code 拡張の esbuild が `@huggingface/tokenizers` と `@img/colour` を解決できず `npm run package` が失敗する
- sharp をスタブ化する際、`sharp` を `undefined` にすると `transformers.js` の `utils/image.js` が `Unable to load image processing library.` で throw する
- 新しい `@huggingface/transformers` では `dtype` 未指定だと Node 既定で `fp32` となり `onnx/model.onnx` を探す。同梱モデルは `onnx/model_quantized.onnx` のため `ModelFileNotFoundError` になる
- `extensions/vscode/NOTICE.txt` が削除済み vendor の `@xenova/transformers` を参照していた
- `FORK_CHANGES.md` の手動セクションが削除済み vendor と旧 vendor 変更ファイル一覧を参照していた

## 問題に対し試行したこと

- `core/node_modules/onnxruntime-node` の `dist/backend.js`, `dist/binding.js`, `dist/index.js` を確認
- `extensions/vscode/out/extension.js` 内の `backend_2`, `listSupportedBackends`, `onnxruntime_binding` を検索
- `extensions/vscode/out/onnxruntime_binding-7ITOAGQK.node` を直接Nodeで読み込み、`listSupportedBackends` が存在するか確認

## このテーマで分かった情報(ナレッジ候補)

- `onnxruntime-node@1.31.1` の `dist/index.js` はモジュール読み込み時に `backend_2.listSupportedBackends()` を実行する
- `dist/backend.js` の `listSupportedBackends` は native binding の `binding.listSupportedBackends` から取得される
- `extensions/vscode/scripts/esbuild.js` は `.node` を `file` loader で扱っている
- その結果、バンドル内では `require(...onnxruntime_binding.node)` が native module ではなく path string を返す
- そのため `binding` が文字列になり、`binding.listSupportedBackends` が `undefined` になる
- 直接 native `.node` を読み込むと `listSupportedBackends` は関数として存在するため、native binding自体の欠落ではなくバンドル側のnative module扱いが問題である
- `core/vendor/modules/@huggingface/transformers/src` の import 経路を追跡し、`@huggingface/tokenizers` が vendor 内の `src` から Node 解決規則で見つからないことを確認した
- `@huggingface/transformers` の dist は tokenizers/colour を内包していることを確認しつつ、既存の dynamic import は `src/transformers.js` を参照しているため src 解決が必要であることを確認した
- `@huggingface/tokenizers` を vendor 配下で解決する esbuild プラグインを追加した
- `sharp` はテキスト Embedding では不要だが native 依存を top-level で読み込むため、esbuild プラグインでスタブ化した
- `sharp` スタブを `undefined` にすると `utils/image.js` が `Unable to load image processing library.` で throw するため、truthy な関数スタブへ変更した
- `TransformersJsEmbeddingsProvider.ts` の pipeline 呼び出しに `dtype: "q8"` を追加し、`model_quantized.onnx` を読むようにした
- vendored `dtypes.js` の `@webgpu/types` 参照が core の `tsc:check` で型定義不足を引き起こすため、不要な `/// <reference>` を削除した
- `extensions/vscode/NOTICE.txt` の third-party notices を `@huggingface/transformers` と `@huggingface/tokenizers` に更新した
- `FORK_CHANGES.md` の手動セクションにあるベンダー変更一覧と第三者帰属を `@huggingface/*` に更新した
- `onnx-node.js` の dynamic require を静的 import に変更し、`onnxruntime-node` がバンドルされ既存の native binding パッチが適用されるようにした
- `TransformersJsEmbeddingsProvider.ts` の dynamic import 前に `ORT_DISABLE_TELEMETRY=1` を設定した

## このテーマで新しく決めたこと(ADR候補)

- `onnxruntime-node` の native binding は esbuild の `file` loader でバンドルせず、外部依存または明示的なruntime copyで扱うべきである
- VSIX で配布する場合、外部依存は package.json に追加するだけでは利用者に届かない
- このリポジトリの VS Code 拡張は `vsce package --no-dependencies` を使い、`.vscodeignore` で `node_modules/**` を除外している
- 外部依存として実行時に解決させるなら、`out/node_modules` 配下に同梱する必要がある
- `onnxruntime-node` を外部依存にする場合、`onnxruntime-common`, `adm-zip`, `global-agent` などの runtime 依存も同梱またはバンドルで解決する必要がある
- native binding は platform/arch ごとに正しく同梱する必要がある
- `extensions/vscode/scripts/esbuild.js` に esbuild plugin を追加し、`onnxruntime-node/dist/binding.js` の native binding require をバンドル後の `__dirname/../bin/napi-v6/...` へ差し替えた
- この方針では `onnxruntime-node` の JS はバンドルしたまま、native module の読み込みだけ実行時に解決する
- `extensions/vscode/bin/napi-v6/...` は `prepackage.js` が `core/node_modules/onnxruntime-node/bin` からコピーするため、VSIX でも `out/extension.js` の `../bin` として参照できる
- 再ビルド後、`out/extension.js` の `exports2.binding` は hashed path ではなく runtime `require(require("path").join(__dirname, "..", "bin", ...))` になった
- `core/vendor/package.json` の `@xenova/transformers` を `@huggingface/transformers` に置き換える案は、長期的には検討価値があるが今回の hotfix とは別問題
- `@huggingface/transformers` latest は `onnxruntime-node@1.30.0` / `onnxruntime-web@1.31.0-dev...` を依存に持つため、現在の `onnxruntime-node@1.31.1` とは比較的近い
- ただし import 経路、package exports、prepackage の ONNX Runtime DLL 名検証、モデルキャッシュ、バンドルサイズに影響する
- `@huggingface/transformers/src` を import する場合は、vendor 内の `@huggingface/tokenizers` を esbuild プラグインで明示的に解決する
- テキスト Embedding 用途では `sharp` をスタブ化し、VSIX に native image processing 依存を含めない
- ただし `sharp` スタブは `transformers.js` の top-level チェックを通すため truthy な関数にし、実際の画像処理が呼ばれた場合のみ失敗させる
- `all-MiniLM-L6-v2` の同梱モデルが `model_quantized.onnx` であるため、`TransformersJsEmbeddingsProvider` は pipeline 呼び出しで `dtype: "q8"` を明示する
- vendored コードの不要な `/// <reference types="@webgpu/types" />` は、core の型チェックを壊さないために削除する
- `NOTICE.txt` の third-party notices は、実際の vendor 構成に合わせて更新する
- `FORK_CHANGES.md` の生成マーカーより下は手編集せず、生成スクリプトに委ねる
- `FORK_CHANGES.md` の手動セクションにあるベンダー変更一覧と第三者帰属は、vendor 置換時に手動で更新する
- 現在の vendor 構成はビルド動作を優先し、まずは削減しない
- `onnxruntime-node` は vendor の 1.30 ではなく core の 1.31.1 をバンドルする
- `core/vendor/package.json` を書き換えるだけでは実際の import 経路は変わらない。`core/llm/llms/TransformersJsEmbeddingsProvider.ts` の import と vendored 配置を同時に更新する必要がある
- `@huggingface/transformers/src` を直接 import すると、package.json の exports や dist に含まれる依存ではなく、Node の node_modules 解決に依存する
- `@huggingface/tokenizers` は `core/vendor/modules/@huggingface/tokenizers/dist/tokenizers.cjs` に存在するが、`@huggingface/transformers/src` からはそのままでは解決されない
- `@huggingface/transformers` の image utils は `sharp` を static import し、sharp は native binary を top-level で require するため、VSIX に platform-specific native を同梱しないと import 時に失敗しうる
- `@huggingface/transformers/src/utils/image.js` は `apis.IS_WEB_ENV` が false のとき `sharp` が falsy なら top-level で `Unable to load image processing library.` を throw する
- `@huggingface/transformers` の `pipeline()` で `dtype` を省略し、モデル名を明示指定すると device 既定 dtype が使われる。Node の既定は `fp32` で、suffix は空文字列となり `model.onnx` を探す
- `dtype: "q8"` を指定すると suffix が `_quantized` となり、同梱の `model_quantized.onnx` を読み込める
- vendored `@huggingface/transformers/src/utils/dtypes.js` の `@webgpu/types` 参照は、core の `tsc:check` で型定義不足を引き起こす
- `onnx-node.js` が `createRequire` で `onnxruntime-node` を動的 require すると、esbuild はそれをバンドルできず、実行時に `out/node_modules` 等の外部解決が必要になる
- 静的 import にすると `onnxruntime-node` がバンドルされ、`extensions/vscode/scripts/esbuild.js` の `onnxruntime-node-binding` plugin が native binding を `../bin/napi-v6/...` へ差し替えられる
- core 側の `onnxruntime-node@1.31.1` を使うことで、prepackage がコピーする native binary と JS のバージョンを揃えられる
