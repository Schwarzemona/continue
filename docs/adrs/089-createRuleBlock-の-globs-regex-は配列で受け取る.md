---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 089: createRuleBlock の globs/regex は配列で受け取る

## 状態

受理済み（2026-12-26）

## 背景

`createRuleBlock` ツールの `globs` / `regex` はスキーマも実装も `string` 固定だったが、引数説明は配列の例（`['**/*.{ts,tsx}']`、`['src/**/*.ts', 'tests/**/*.ts']`）を示していた。説明どおりに渡すと frontmatter には次のような 1 本の glob 文字列が書き出されていた。

```yaml
globs: "['gui/**/*.{ts,tsx,css}']"
```

`markdownToRule` の `getGlobPattern` は文字列をそのまま単一 glob として保ち、`getSystemMessageWithRules` の `matchesGlobs` は `minimatch(filePath, "['gui/**/*.{ts,tsx,css}']")` を evaluate するため、ルールは無声で発火しなかった。実運用で `.continue/rules` の 3 件がこの形で無発火になり、frontmatter を手で修正する必要が生じた。`coerceArgsToSchema` も schema の `type` が `string` の場合は配列を `JSON.stringify` する。

## 決定

- `core/tools/parseArgs.ts` へ `getOptionalStringOrStringArrayArg` を追加する。配列は要素が文字列かつ空白のみでないことを検証して trim し、JSON 配列を文字列で渡した場合も配列へ復元する。JSON として読めない値（文字クラスを含む glob `[abc]/*.ts` など）は 1 本の文字列のまま返す。空配列と空白のみの文字列は未指定（`undefined`）とする
- `createRuleBlockImpl` の `globs` / `regex` は上記 helper で受け取る。`description` は `getOptionalStringArg` のまま
- ツール schema の `globs` / `regex` は `type: "array"` + `items: { type: "string" }` とし、引数説明と system message の例（`["**/*.js"]`）も配列渡しに揃える。1 本だけなら文字列でも受理する旨を説明に明記する
- 保存側の `createMarkdownRule`（`@continuedev/config-yaml`）は `string | string[]` を受理済みのため、YAML 配列として `globs:` / `regex:` が出力される。frontmatter の整形は行わない
- 既存テスト（`string` 渡しで frontmatter が 1 本の glob として保たれること）は変更せず、配列渡し・JSON 配列文字列・文字クラス glob・不正要素の回帰テストを `tools/parseArgs.vitest.ts` と `tools/implementations/createRuleBlock.vitest.ts` に追加する

## 影響

- プラス: 説明と schema が整合し、ルールが無声で発火しなくなる。frontmatter を直接編集する場合も YAML 配列として記述できる
- プラス: `string` 渡しも helper が受理するため、既存の呼び出し手順は壊れない
- マイナス: 上流の `createRuleBlock` 定義とは型が分岐し、上流取り込み時にコンフリクト候補となる
- マイナス: ツール schema を自作の tool override や外部連携で `string` 前提で参照している場合は見直しが必要
