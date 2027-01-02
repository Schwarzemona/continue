---
name: codebase toolがあれば索引作成を開始する
copyright: © 2026 Schwarzemona All rights reserved.
---

# codebase toolがあれば索引作成を開始する

## 事実

- `CodebaseIndexer` は以前、`config.contextProviders` に `dependsOnIndexing` を持つ provider が無いと索引作成を開始しなかった。
- `codebase` ツールは `retrieveContextItemsFromEmbeddings` を使い、索引に依存する。
- `codebase` provider を GUI の `@` 候補に出さない場合、`config.contextProviders` だけでは索引作成を開始できない。
- `codebase` ツールは `experimental.enableExperimentalTools` が有効なとき `config.tools` に追加される。

## 実装

```ts core/indexing/CodebaseIndexer.ts
private hasCodebaseTool(config?: ContinueConfig): boolean {
  return !!config?.tools?.some(
    (tool) => tool.function.name === BuiltInToolNames.CodebaseTool,
  );
}
```

```ts core/indexing/CodebaseIndexer.ts
return (
  !!config.contextProviders?.some(
    ({ description: { dependsOnIndexing } }) => dependsOnIndexing,
  ) || this.hasCodebaseTool(config)
);
```

`getIndexesToBuild` では、`codebase` ツールがある場合に次の索引種別を追加する。

```ts core/indexing/CodebaseIndexer.ts
const codebaseIndexTypes: ContextIndexingType[] = [
  "embeddings",
  "fullTextSearch",
  "chunk",
];
```

## 注意点

- embeddings モデルが無ければ索引作成は開始しない。
- `disableIndexing` が true なら索引作成は開始しない。
- GUI の索引設定は、索引作成が行われる状態かどうかを表示する。
- `willIndex` は codebase 索引基準のため、docs 索引を独立条件で表示するなら追加判定が必要。
