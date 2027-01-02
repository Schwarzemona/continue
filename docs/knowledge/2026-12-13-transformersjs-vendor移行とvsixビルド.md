---
name: Transformers.js vendor移行とVSIXビルド
copyright: © 2026 Schwarzemona All rights reserved.
---

# Transformers.js vendor移行とVSIXビルド

## 事実

- `TransformersJsEmbeddingsProvider` は `core/vendor/modules/@huggingface/transformers/src/transformers.js` を dynamic import している。
- `@huggingface/transformers/src` は `@huggingface/tokenizers` を import するが、vendored `src` からは Node の `node_modules` 解決で見つからない。
- `@huggingface/tokenizers` は `core/vendor/modules/@huggingface/tokenizers/dist/tokenizers.cjs` に配置し、esbuild プラグインで明示解決する。
- `@huggingface/transformers/src/utils/image.js` は Node 環境で `sharp` が falsy だと import 時に `Unable to load image processing library.` を throw する。
- テキスト Embedding 用途では `sharp` は不要だが、truthy な関数スタブにしないと top-level チェックで失敗する。
- 新しい `@huggingface/transformers` では `pipeline()` の `dtype` 未指定時、Node 既定は `fp32` で suffix が空になり `model.onnx` を探す。
- 同梱の `all-MiniLM-L6-v2` は `model_quantized.onnx` を持つため、`dtype: "q8"` を指定して `_quantized` suffix を選ばせる。
- `onnx-node.js` が `createRequire` で `onnxruntime-node` を動的 require すると、esbuild は `onnxruntime-node` をバンドルできない。
- `onnxruntime-node` を静的 import すると、`extensions/vscode/scripts/esbuild.js` の `onnxruntime-node-binding` plugin が native binding require を `../bin/napi-v6/...` へ差し替えられる。
- vendored `dtypes.js` の `/// <reference types="@webgpu/types" />` は、core の `tsc:check` で `@webgpu/types` 型定義不足を引き起こす。

## 運用メモ

- `core/vendor/package.json` を書き換えるだけでは import 経路は変わらない。`TransformersJsEmbeddingsProvider.ts` の import 先と vendored 配置を同時に更新する。
- `NOTICE.txt` と `FORK_CHANGES.md` の手動セクションは vendor 置換時に実態へ合わせて更新する。
- `FORK_CHANGES.md` の生成マーカーより下は手編集せず、`fork-notice` スクリプトまたは CI に委ねる。
- `@huggingface/transformers/dist` と `types` は現在の `src` import では必須ではないが、vendor 再現性を優先して当面は保持する。
- `@huggingface/tokenizers/dist` は esbuild プラグインが解決するため必須である。
