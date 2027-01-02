---
name: ContextItemの形契約とweb検索の自前サーバー接続方法
copyright: © 2026 Schwarzemona All rights reserved.
---

# ContextItemの形契約とweb検索の自前サーバー接続方法

## 事実

### ContextItemの必須形状（core/index.d.ts）

- `ContextItem` は `{ content: string; name: string; description: string; uri?: { type: "file" | "url"; value: string }; editing?, editable?, icon?, hidden?, status? }`
  - `name` と `description` は**必須**。`title` というフィールドは存在しない（サーバーJSONの title は `name` へ写す）
  - `uri.type` の許可値は `"file" | "url"` のみ。`"web"` 等は型エラー
- コンテキスト生成関数が返すのは `ContextItem[]`（ID付きが必要な場面は `ContextItemWithId`）

### web検索の配線（ADR 030 の実装）

- `core/context/providers/WebContextProvider.ts` が契約の単一の源
  - `fetchSearchResults(query, url, fetchFn)`: `POST url`、body `{"q": query}`、応答は `[{title, url, desc, content}]`。これらを `{ name: title, description: desc, content, uri: { type: "url", value: url } }` へ変換。`!resp.ok` は日本語エラーで throw
  - `getWebSearchUrl(config)`: `config.contextProviders.find(p => p.description.title === "web")?.options?.url` を返す。`searchWeb` ツール（`core/tools/implementations/searchWeb.ts`）も同じ関数でURL解決する
- providerの `options` 参照には `as any` が必要。`IContextProvider` 型には `options` が無く、実行時の concrete な `BaseContextProvider` は `constructor(options: { [key: string]: any })` で受ける（`core/context/index.ts`）。クラスに `options: { url?: string }` と宣言すると strictPropertyInitialization で落ちるので**宣言しない**（baseのany型optionsを見る）
- config.yaml 側では `contextProviders: [{ name: web, params: { url: "https://my-search.example/api" } }]` の `params` が provider の `options` へ流れる

## 手順・パターン

- 新しい context provider / コンテキスト生成関数を書くときは先に `ContextItem` の required 3フィールド（content/name/description）を満たす形を決める。サーバーやツール独自フィールド（title等）はそのまま流さず写像する
- 検索URLのように「providerの外（ツール）からも要る設定値」は、provider検索関数（`getWebSearchUrl`形式）を export して1箇所に統一し、provider自身も `this.options.url ?? 解決関数(config)` の順で読む
- providerの `description.title`（例 `"web"`）が config から逆lookupするkeyになるため、安易に変更しない

## 副次知見

- Zodスキーマは unrecognized key を strip するため、config-yamlスキーマからフィールドを削除しても既存configの残存記述は壊れない（読み捨てられる）。`useLocalCrawling` 等の削除はこの性質で移行コード不要だった

関連: ADR 030 `030-remove-telemetry-and-self-hosted-web-search.md`
