---
name: ADR 062 - 暗黙的なコンテキストプロバイダの getContextItems におけるフォールバック
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 062 - 暗黙的なコンテキストプロバイダの getContextItems におけるフォールバック

## 状態

受理済み（2026-12-14）

## 背景

`config.contextProviders` にプロバイダを追加すると、GUI の `@` 候補に表示される。一方、GUI は `codebase` や `currentFile` を暗黙的に `context/getContextItems` へリクエストすることがある。暗黙的なリクエストのみを許可したい場合でも、明示的に登録すると `@` 候補に表示されてしまう。

## 決定

- `loadContextProviders.ts` において、`codebase` と `currentFile` をデフォルトで登録しない。
- `core/core.ts` の `context/getContextItems` 内でのみ、暗黙的なプロバイダを一時的に生成する。
- 暗黙的な許可は `IMPLICIT_CONTEXT_PROVIDER_NAMES` で明示的に定義する。
- 当面の許可対象は `codebase` と `currentFile` に限定する。

## 影響

### プラス

- GUI の `@` 候補に影響を与えず、暗黙的なリクエストを処理できる。
- 暗黙的なプロバイダを明示的な許可リストで制御できる。
- `currentFile` は索引に依存せず安全に利用できる。

### マイナス

- プロバイダの生成が `config.contextProviders` の正規経路ではなく、`core.ts` に直接記述される。
- `codebase` はプロバイダの生成だけでは実用的ではなく、索引および embeddings が必要となる。
- 暗黙的なプロバイダの追加・削除を行うには `core.ts` を確認する必要がある。
