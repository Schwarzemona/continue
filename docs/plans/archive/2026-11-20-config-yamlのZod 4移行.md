---
name: config-yaml Zod v4 移行
copyright: © 2026 Schwarzemona All rights reserved.
---

# config-yaml Zod v4 移行

## テーマの目的

`continue/packages/config-yaml` を Zod 3 から Zod 4（4.6.7）へ移行し、Codemod 実行後に残存する型エラーと非推奨 API を解消する。スコープは config-yaml パッケージ内に限定する。

## テーマのコンテキスト

- Codemod 実行済みだが `tsc` 型エラーが複数残存していた。
- 根本原因は 2 つ:
  1. 1 引数版 `z.record(z.string())` が Zod 4 では禁止（`Record<string, unknown>` への汚染が unroll/validation/convertJson へ波及）。
  2. `usesSchema: z.ZodTypeAny`（非推奨）による `uses` の `unknown` 推論。
- `core/package.json` は `"zod": "file:../packages/config-yaml/node_modules/zod"` で共有参照しており、core 側の zod4 移行は別工程。

## テーマの作業計画

1. `src/schemas/index.ts`: 5 か所の `record` を 2 引数化、`usesSchema` を `z.ZodType<string>` へ。
2. `src/schemas/models.ts`: `headers` / `extraBodyProperties` を 2 引数化。
3. `src/schemas/mcp/index.ts`: `env` を 2 引数化。
4. `src/scripts/generateJsonSchema.ts`: `zod-to-json-schema` を `z.toJSONSchema()` へ置き換え。
5. `package.json` から `zod-to-json-schema` devDep を除去。
6. `src/load/unroll.ts` の `formatZodError` を `issues` ベースへ修正。
7. `tsc` / テストでの検証（ユーザー側実行）。

## テーマでの問題

- multi-edit を並列呼び出した編集（models.ts / mcp/index.ts）が「編集成功」報告でも actually 反映されていなかった。ユーザーの指摘でマルチエディットは逐次実行が必要と判明。
- `zod-to-json-schema@^3.25.2` は Zod 3 型専用で Zod 4 の `ZodObject` と非互換。
- Zod 4 の `ZodError` から `errors` が削除され `issues` へ移行（tsc エラー不出走だがランタイムバグ化していた）。
- ビルド実測で `unroll.ts TS2339: Property 'filePath' does not exist on type 'never'`。`usesSchema` 修正により `uses` が `string` と正確に推論された結果、`typeof uses !== "string"` で `never` に窄小し `.filePath` 参照が不正となった。grep 検索で `filePath` を持つ `uses` オブジェクトはリポジトリ内どこにも生成されないことを確認（実質的に死んだ防御コード）。
  - 第一試行の「ローカル変数に `string | Record<string, unknown>` を注釈」は失敗。初期型が `string` なので `string` は union の第一メンバに窄小され、`typeof !== "string"` 先は依然 `never` で TS2339 が残った。

## 問題に対し試行したこと

- `z.ZodType<string>` の共変性検証: classic `ZodType<out Output, out Input, out Internals>` の `out` 注釈と `$ZodStringInternals<string>` の `output: string` を型定義読み取りで確認し、`ZodString` の代入可能性を確定。
- ジェネリック `U extends z.ZodTypeAny = typeof defaultUsesSchema` 方式は「U could be instantiated with a different subtype」で不可と学習 previously。
- JSON Schema 出力互換性保持のため、既存生成物 `schema/config-yaml-schema.json` が `$ref: "#/definitions/ConfigYaml"` + `definitions` 形式であることを確認し、`meta({ id: "ConfigYaml" })` + `target: "draft-7"` + `reused: "inline"` + `unrepresentable: "any"` で模倣する方針とした。
- TS2339 対する第二試行: 到達不能分支を削除し `msg` を `JSON.stringify(unrolledBlock.uses)` 一本化。user 実測でビルド型エラーゼロ、かつ `npm run generate-schema` 再生成後の `schema/config-yaml-schema.json` に git 差分なし（VS Code YAML 拡張向けの出力形式互換が満たされている証左）。最終関門の jest テスト（`npm test`）も成功し、テーマ完了。関連決定は ADR 006・ADR 007、集約知識は `knowledge/2026-11-20-zod4-migration.md` を参照。

## このテーマで分かった情報

- Zod 4 `z.record` は `(keyType, valueType)` 必須。1 引数版は Value が `core.SomeType` デフォルトで `Record<string, unknown>` になる。
- classic `z.ZodType` には `.meta(data)` があり `z.globalRegistry` へ id 登録できる。`z.toJSONSchema` は `v4/classic/external.d.ts` 経由で export 済み。
- `ToJSONSchemaParams` は `v4/core/to-json-schema.d.ts` にある（`target` / `unrepresentable` / `reused` / `io` / `override` / `cycles`）。
- classic `ZodError` は `issues` のみ（`format()` / `flatten()` は非推奨、`treeifyError` 推奨）。
- `AnyZodObject` は Zod 4 に存在せず（compat.d.ts 確認済み）。`core/data/log.ts` に `AnyZodObject` が残存（core 移行時の課題）。
- multi-edit は他のマルチエディットと並列実行すると編集が失われることがある。必ず単独・逐次で呼び出す。
- `z.infer` の推論が正確になると、かつて `unknown`/`any` 由来で通っていた防御的分岐が `never` 窄小で TS2339 になる。union 型注釈での回避は失敗した（初期型 `string` は narrowing で union 全体に拡大されず、`typeof !== "string"` 分岐は `never` のまま）。正解は到達不能分岐の削除であり、`JSON.stringify(uses)` 一本化で型とランタイム挙動の両方が整合する。

## このテーマで新しく決めたこと

- 1 引数 record の置換は意味論を保存する `z.record(z.string(), z.string())`（`z.any()` 値は `z.record(z.string(), z.any())`）を採用する。
- `usesSchema` パラメータ型は deprecated な `z.ZodTypeAny` ではなく `z.ZodType<string>` を使う。
- JSON Schema 生成は Zod 4 ネイティブ `z.toJSONSchema()` を使い、`zod-to-json-schema` 依存は除去する。
- multi-edit は並列呼び出ししない（ユーザーの合意事項）。
