# ADR 013: StyledMarkdownPreview の Markdown パイプラインを react-markdown に統一

## ステータス

受理済み（2026-11-22 に gui の tsc/vitest/eslint/prettier で実測確認。Chat/EditToolScenarios の e2e 的 chat-tests も復帰）

## コンテキスト

gui は既に `react-markdown@10`（unified 11 / `hast-util-to-jsx-runtime`）を package-lock に依存として持っていたが、`StyledMarkdownPreview` は `react-remark@2.1.0`（内部で `unified@9`/`remark-rehype@8`/`rehype-react@6`/`hast-to-hyperscript@9`）を使い続けていた。React 19 への更新で `hast-to-hyperscript@9` の React 要素判定（`h('div')._owner` / `_store` 参照）が破綻し、KaTeX が生成した inline `style` が object 化されないまま React に渡り、The style prop expects a mapping... でクラッシュするようになった。

`react-remark` は更新が停止しており、unified 11・React 19 と公式に両立する計画がない。`react-markdown` 側は unified 11 シリーズと完全に整合し、React 18/19 の jsx/jsxs で style を安全に object 化する。パイプラインを統一しないと、Markdown/ rehype プラグイン系(`remark-math` `rehype-katex` `rehype-highlight`)を二系統で維持する技術的負債が残る。

## 決定

- `StyledMarkdownPreview` の Markdown パイプラインは `react-markdown` に統一する。`react-remark` は削除し、package.json・package-lock.json からも除去する
- プラグイン定義(`annotateCodeNodes` / `indexCodeBlocks`)はコンポーネントファイルに閉じ込めず、`src/components/StyledMarkdownPreview/markdownPlugins.ts` に共有する。テストからも同一のプラグインを使う
- 旧 `remark-rehype@8` の allowDangerousHtml: false と同じ raw html 除去挙動を維持するため、`<Markdown skipHtml>` を使う
- 空ソースなどの境界条件では plugin 側で防御する(unified 11 は throw を握りつぶさない)。`lastNode?.type` 等のガードを必須とする
- Markdown pipeline のリグレッションテスト(`markdownPipeline.test.tsx`)を `renderToStaticMarkup` で保持する。KaTeX の style object 化、Table 構造、code block skipHtml、empty source を検証対象とする

## 結果

- プラス: React 19 の production でクラッシュしない。unified 系が unified 11 に統一され、KaTeX / GFM Table / code block highlight が単一系統になる。`react-remark` 依存の internal 制約(unified 9 / class-based `options`)から解放される。plugin 例外が顕在化するため、暗黙の null によるクラッシュが未来に顕在化しやすくなる
- マイナス: `react-markdown@10` は `<Markdown>` の props 型が strict で、`data-*` を読む custom component は `Record<string, any> & ExtraProps` 等の追加注釈が必要。remark plugin の `hProperties.key` 付与が React 19 で key のスプレッドによる警告を起こすため、自動 key 付与に委ねる設計変更が必要となった
- 検証: Chat.test.tsx / EditToolScenarios.test.tsx の 2 失敗は旧実装に stash して再現、`react-markdown` 導入後 `annotateCodeNodes` の `lastNode?.type` ガードで解消。GUI 全体 `npm test` 38 files / 373 tests 通過、`npx tsc` exit 0、eslint (max-warnings 0) / Prettier clean
