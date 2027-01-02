---
name: ADR 061 - Transformers.js ベンダーを @huggingface へ移行
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 061 - Transformers.js ベンダーを @huggingface へ移行

## 状態

受理済み（2026-12-13）

## 背景

旧ベンダーの `@xenova/transformers` は `onnxruntime-node` の `listSupportedBackends` を実行時に解決できず、組み込み Embedding 生成時に `TypeError` が発生していた。一方、新しい `@huggingface/transformers` は `src` インポート時に `@huggingface/tokenizers` と `sharp` 系の依存関係を引き込み、VS Code 拡張の esbuild および VSIX 配布において、解決不能なネイティブ依存を生む可能性があった。

## 決定

- `core/vendor/modules/@xenova/transformers` を削除し、`@huggingface/transformers` と `@huggingface/tokenizers` をベンダーとして導入する。
- `TransformersJsEmbeddingsProvider` は `@huggingface/transformers/src/transformers.js` を dynamic import し続ける。
- `@huggingface/tokenizers` は esbuild プラグインを用いて `core/vendor/modules/@huggingface/tokenizers/dist/tokenizers.cjs` へ明示的に解決する。
- `sharp` は常に真を返す関数スタブへ差し替え、画像処理が実際に呼び出された場合のみ失敗させる。
- `onnx-node.js` の `onnxruntime-node` 読み込みを dynamic require から静的 import に変更し、esbuild のバンドル対象に含める。
- `all-MiniLM-L6-v2` の同梱モデルが `model_quantized.onnx` であるため、pipeline 呼び出しに `dtype: "q8"` を明示する。
- ベンダー化された `dtypes.js` の `@webgpu/types` 参照を削除し、core の型チェックに影響を与えないようにする。
- `NOTICE.txt` と `FORK_CHANGES.md` の手動セクションを、新しいベンダー構成へ更新する。

## 影響

### プラス

- 組み込み Embedding における `listSupportedBackends` の実行時エラーが解消される。
- VSIX ビルド時に `@huggingface/tokenizers` および `sharp` の未解決エラーを回避できる。
- `onnxruntime-node` のネイティブバインディングを、`prepackage.js` がコピーする `bin` 配下から実行時に解決できる。
- 同梱の量子化モデルを正しい dtype で読み込める。

### マイナス

- ベンダーディレクトリに新しい `@huggingface/transformers` と `@huggingface/tokenizers` の多数のファイルが追加される。
- `sharp` はスタブ化されるため、画像処理系の pipeline はこの拡張ビルドでは動作しない。
- `@huggingface/transformers/src` を import し続けるため、ベンダー内部のインポート経路を追跡する必要がある。
- 将来的にベンダーファイルの削減を行う場合、実際にインポートされるファイルとされないファイルの検証が必要になる。
