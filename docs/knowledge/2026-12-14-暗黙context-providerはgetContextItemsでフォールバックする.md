---
name: 暗黙context providerはgetContextItemsでフォールバックする
copyright: © 2026 Schwarzemona All rights reserved.
---

# 暗黙context providerはgetContextItemsでフォールバックする

## 事実

- GUI の `@` 候補は `config.contextProviders` 由来である。
- `config.contextProviders` に provider を追加すると、GUI の `@` 候補にも表示される。
- GUI が `context/getContextItems` を呼ぶとき、provider が `config.contextProviders` に無ければ従来は空配列を返していた。
- `core/core.ts` の `getContextItems` 内で一時的な provider を生成すれば、`config.contextProviders` に登録せずに暗黙リクエストだけを通せる。
- 暗黙許可は `IMPLICIT_CONTEXT_PROVIDER_NAMES` で明示する。

## 実装

```ts core/core.ts
const IMPLICIT_CONTEXT_PROVIDER_NAMES = new Set(["codebase", "currentFile"]);
```

```ts core/core.ts
private getImplicitContextProvider(
  name: string,
): IContextProvider | undefined {
  if (!IMPLICIT_CONTEXT_PROVIDER_NAMES.has(name)) {
    return undefined;
  }

  const cls = contextProviderClassFromName(name as ContextProviderName);
  if (!cls) {
    return undefined;
  }

  return new (cls as unknown as new (options: any) => IContextProvider)({});
}
```

```ts core/core.ts
const provider =
  config.contextProviders?.find(
    (provider) => provider.description.title === name,
  ) ?? this.getImplicitContextProvider(name);
```

## 注意点

- `loadContextProviders.ts` の `defaultProviders` に追加すると `@` 候補に出る。
- `codebase` は provider 生成だけでは実用せず、embeddings モデルと索引が必要。
- `currentFile` は索引に依存しない。
- `docs` は provider 生成だけでは薄く、docs ソース登録とインデックスが必要。
