# web-tree-sitter 0.27 API 変更の知識

`continue/core` の web-tree-sitter 0.27 更新で実測・確認した API 差分の集約（テーマ「coreとguiのパッケージ更新型エラー修正」第1・3波）。

## エクスポート構造

- 既定 export 廃止（named のみ）。core での利用は `{ Node as SyntaxNode, Parser, Query, QueryMatch, Tree, Point, Language }` の named import に統一（`Node` は DOM 型と衝突するため別名必須）。
- `SyntaxNode` → `Node` へ改名。`Tree` / `Point` / `Query` / `QueryMatch` / `Language` は named export。

## 廃止・改名 API

- `Language.query()` 廃止 → `new Query(language, source)`。
- `Parser.getLanguage()` 廃止 → `parser.language` プロパティ。
- `Parser.init` / `new Parser` の既定 import 崩れ（named import 必須へ）。
- `QueryMatch.pattern` → `patternIndex` へ改名。
- `Language.load(path)` は static のまま（変更不要）。

## parse() の null 返却（最重要）

- `Parser.prototype.parse` の戻り値は `Tree | null`。全呼び出し箇所に null ガードが必須。
- ガード適用済み: `core/util/treeSitter.ts`、`core/autocomplete/util/ast.ts`、`core/autocomplete/context/ImportDefinitionsService.ts`、`core/indexing/chunk/code.ts`、`core/indexing/CodeSnippetsIndex.ts`、`core/edit/lazy/deterministic.ts`（`nodeSurroundedInLazyBlocks` と `deterministicApplyLazyEdit` の old/new 2箇所）。
- ガードの様式は「TypeScript の絞り込み知識」参照（`2026-11-20-react19-types-and-null-narrowing.md`）。

## 波及

- `extensions/vscode/tsconfig.json` は core ソースを include するため、core の修正は vscode の型チェックへ直接波及する（vscode 側の `src/autocomplete/lsp.ts`・`src/util/expandSnippet.ts` も named import + null ガードへ追従済み）。
- `core/config/types.ts` の文字列内宣言の `Parser.SyntaxNode` は JetBrains 側型宣言として未追従（tsc には出ない）。
