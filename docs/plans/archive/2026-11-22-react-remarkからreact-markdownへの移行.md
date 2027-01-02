---
name: react-remarkからreact-markdownへの移行
copyright: © 2026 Schwarzemona All rights reserved.
---

# react-remarkからreact-markdownへの移行

## テーマの目的

`The 'style' prop expects a mapping with style properties...` 例外で Markdown レンダリングがクラッシュしていた。React 19移行後の GUI で、StyledMarkdownPreview のパイプラインを安全に動かせる状態戻し、再発防止のリグレッションテストを残すこと。

## テーマのコンテキスト

- 状況: gui は React 19.3.1 / react-markdown 10.1.0 へ更新されていたが、`StyledMarkdownPreview` は `react-remark@2.1.0` を使い続けていた
- 情報: `react-remark` は `rehype-react@6` / `hast-to-hyperscript@9` に依存。`hast-to-hyperscript@9` は `h('div')._owner || ._store` の有無で React 要素か判定し、true のときだけ hast の `hProperties.style` を object 化する。React 19 の production ビルドでは JSX 要素の内部フィールド (`_owner`/`_store`) が消えているため、この判定が破綻し style が文字列のまま React に渡る
- 背景: `react-remark` 最新版(2.1.0)でも internal の unified は 9 系列に固定で、react-markdown 10 と統一できない

## テーマの作業計画

1. プラグインチェーンで style が文字列のまま React に渡ることを再現で確認
2. `index.tsx` を `react-markdown@10` の `<Markdown>` へ移行
3. プラグイン定義を `markdownPlugins.ts` へ抽出する
4. `remarkTables` の `key` 付与で React 19 の key spread warning が出ないか確認
5. `react-remark` を package.json から削除
6. 境界ケース(空ソース)/KaTeX style object/Table をリグレッションテスト化
7. `npx tsc` / `npm test` / lint / Prettier すべて確認

## テーマで完了した作業

- `src/components/StyledMarkdownPreview/index.tsx` を `react-markdown@10` に移行。`remarkPlugins`/`rehypePlugins` をモジュールスコープ常数化、`components` は `Components` 型注釈、`skipHtml` で raw html 除去挙動を旧 `remark-rehype@8` 動作に合わせる
- `src/components/StyledMarkdownPreview/markdownPlugins.ts` を新規作成。`annotateCodeNodes` / `indexCodeBlocks` を共有。`lastNode?.type` でガード(空ソースで throw する unified 11 に対応)
- `src/components/StyledMarkdownPreview/utils/remarkTables.tsx` の bodyRow から `hProperties.key` を除去(React 19 で `<tr {...props}/>` の key spread warning 回避、行 key は `hast-util-to-jsx-runtime` 自動付与に委ねる)
- `src/components/StyledMarkdownPreview/rehypeHighlightPlugin.ts` の戻り値を `[typeof rehypeHighlight, Options]` tuple で明示(unified 11 の PluggableList 型に適合させる)
- `src/components/StyledMarkdownPreview/markdownPipeline.test.tsx` 新規。KaTeX/Table/code/skipHtml/empty-source すべてを `renderToStaticMarkup` で検証
- `gui/package.json` から `react-remark` を除去(uninstall)。lock と package.json を整合させ、npm ci 後も再現することを確認
- 検証: `npx tsc -p ./ --noEmit` exit 0 / GUI 全体 `npm test` 38 files 373 tests 全通過 (Chat / EditToolScenarios の 2 失敗も解消) / `eslint --max-warnings 0` clean / Prettier clean

## テーマでの問題

- gui の既存依存更新差分 react/tiptap/tailwindcss/vite 等の差分を `git checkout gui/package.json` で消してしまった
- 検証用として一時スクリプトを `continue/gui/repro-style.cjs` / `repro-md.mjs` / `showlines.cjs` に作成し、残すとリポジトリにゴミを残す
- plugin のテストで `remarkTables` import を `./utils/remarkTables` と誤り vitest で import 解決に失敗

## 問題に対し試行したこと

- `git checkout` のミスは `package-lock.json` の root.packages から dependencies/devDependencies を写して package.json へ復元
- 一時スクリプトは `file_remove` で撤去
- テスト import パスはディレクトリ位置に合わせ `./remarkTables` → 移動で `./utils/remarkTables` 修正

## このテーマで分かった情報(ナレッジ候補)

- unified 11 (`hast-util-to-jsx-runtime`) は `passNode: false`(既定)で `node` prop をコンポーネントに渡さない。旧 `rehype-react@6` と同じく data-* 以外不要
- unified 11 は plugin の throw を素で surface する。unified 9 は `onError` で握りつぶしていたため、旧実装に潜んでいた undefined アクセス(例: `tree.children[-1].type`)が表面化する
- `remarkTables` で `<tr>` に `hProperties.key` を持たせると React 19 で key spread warning。`hast-util-to-jsx-runtime` 側の自動 key で足りる

## このテーマで新しく決めたこと(ADR候補)

- ADR-013: StyledMarkdownPreview の Markdown パイプラインは `react-markdown` を採用し、`react-remark` は採用しない(更新停止 + unified 9 固定のため)
