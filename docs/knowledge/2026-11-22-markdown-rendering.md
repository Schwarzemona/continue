# Continue GUIにおけるMarkdownのレンダリング

このドキュメントでは、Continue GUI（VS Code拡張機能のWebview）において、Markdownコンテンツ（特に数式記号やテーブル）がどのようにレンダリングされるかを説明します。

## アーキテクチャ

GUIでは、`react-markdown`（unified 11）と`remark`/`rehype`プラグインを用いてMarkdownをReactへレンダリングしています。`hast-util-to-jsx-runtime`経由で hast の style 属性を object に変換して JSX 化するため、KaTeX が生成する inline style も React へ安全に渡ります。

### 数式記号 (LaTeX)

数式記号は、以下のパイプラインを使用してレンダリングされます：

1. **`remark-math`**: 数式ブロック（例：`$ ... $`, `$$ ... $$`）をASTノードに解析します。
2. **`rehype-katex`**: KaTeXライブラリを使用して、これらのノードをHTMLに変換します。
3. **`katex.css`**: 生成されたHTMLに必要なスタイルを提供します。

**設定**:
`StyledMarkdownPreview/index.tsx`において、インライン数式（例：`$\to$`）を有効にするには、`singleDollarTextMath`オプションを`true`に設定する必要があります。

### Markdownテーブル (GFM)

標準のremarkはデフォルトでGitHub Flavored Markdown (GFM)のテーブルをサポートしていないため、Continueではカスタムプラグインの`remarkTables`を使用しています。

**実装ロジック**:

- このプラグインは、Markdown AST内のすべての`paragraph`ノードを走査します。
- 正規表現を使用して、段落の内容がテーブル構造に従っているかどうかを検出します：
  - **ヘッダー**: 少なくとも1つのパイプ（`|`）を含む行。
  - **セパレーター**: 主に`-`, `:`, `|`, および空白文字で構成され、少なくとも1つのパイプ（`|`）を含む行。
  - **ボディ**: 少なくとも1つのパイプ（`|`）を含む1行以上の行。
- マッチが見つかった場合、その段落ノードを、`tableRow`および`tableCell`要素を含む構造化された`table`ノードに置き換えます。

**既知の落とし穴**:

- **改行コード**: 正規表現は`\n`（Unix）と`\r\n`（Windows）の両方の改行コードをサポートしている必要があります。
- **末尾のパイプ**: 行末のパイプが欠落している場合や、パイプの後に空白がある場合でも、テーブルとして検出される必要があります。
- **揃え指定**: セパレーターは `(?:\| *:?-+:? *)+\|` でマッチさせます。コロンは `-+` の前後どちらにも置けますが、後続の空白は繰り返し単位内で消費する必要があります。空白をコロンの前に置く `(?:\| *:?-+ *:?)+` では、`| ---: |` や `| :---: |` で末尾のパイプに到達できず、マッチ全体が失敗してテーブルが段落のまま生のテキストとして表示されます。
- **セル内のインライン記法**: 検出後にセルを再構築する際、内容はテキストノードへ平坦化されるため、`` `code` `` や強調などの装飾は失われます。

**テスト**: 揃えを含むテーブルは `markdownPipeline.test.tsx` で、出力HTMLの `<table class="markdown-table">` と `th`/`td` への `style="text-align:..."` 反映を検証します。

## style prop と空ソースの落とし穴

### KaTeX inline style と style prop mapping

`remark-math` + `rehype-katex` が生成する `hProperties.style` は文字列 (`position:relative`) のまま hast に残ります。`react-markdown` 10.x（`hast-util-to-jsx-runtime`）では hast から JSX を作る段階で style を object 化するため、`The style prop expects a mapping` 例外は発生しません。

旧実装で採用していた `react-remark`（`rehype-react@6` / `hast-to-hyperscript@9`）は `h('div')` の戻り値が React 要素 (`_owner`/`_store` を持つ) かどうかで style string の object 化の要否を判定していました。React 19 では production ビルドの JSX 出力からこれらの内部フィールドが消えたため React 要素と認識されず、style が string のまま React へ渡って例外を投げていました。`react-remark` は更新が止まっており unified 11 系列と両立できないため、GUI では採用していません。

### 空の Markdown ソース

`index.tsx` の `annotateCodeNodes` は code ノードに `data-*` を付与しますが、このとき末尾ノードの種類を見る形で `lastNode?.type === "code" ? lastNode : null` を利用します。unified 9 (旧 react-remark) は `processor.onError()` で plugin 例外を握りつぶしていましたが、unified 11 (react-markdown) は throw するため、plugin 側で `?.` によるガードが必須です。

### 自動 key 付与と `<tr {...props}/>`

`remarkTables` で `<tr>` に `hProperties.key` を持たせると、React 19 では `<tr {...props}/>` 展開時に key spread warning が出ます。テーブル行の key は `hast-util-to-jsx-runtime` の自動付与に任せ、明示しないこと。

## 開発とデプロイ

`data/continue/gui/src`にあるGUIソースコードへの変更は、自動的にはVS Code拡張機能に反映されません。

**ビルドプロセス**:

1. `data/continue/gui`に移動します。
2. `npm install`を実行して、依存関係が最新であることを確認します。
3. `npm run build`を実行して、Reactアプリケーションをバンドルします。
4. 生成されたアセットが`data/continue/extensions/vscode/gui/assets/`に配置されていることを確認します。

**デバッグ**:

- VS Code Webview内で`Ctrl + Shift + I`を使用して、デベロッパーツールを開きます。
- `remarkTables` は正常系ではログを出力しません。テーブル解析に失敗した場合のみ `console.error` がコンソールへ出ます（段落ごとの `console.log` はストリーミング描画で氾濫するため削除済みで、`markdownPipeline.test.tsx` にて正常系の無ログを検証しています）。
- パイプラインの挙動は `markdownPipeline.test.tsx` で生成HTML（`<table>`、`style="text-align:..."`、`class="katex"` 等）を検証して確認します。
