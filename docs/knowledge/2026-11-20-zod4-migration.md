# Zod 4 移行の知識（config-yaml 実測より）

`continue/packages/config-yaml` の Zod 3 → Zod 4（4.6.7）移行で実測・確認した事実の集約。

## z.record の意味論

- Zod 4 の `z.record` は `(keyType, valueType)` の 2 引数が必須。1 引数版は使用不可（TS2554）。
- Zod 3 の `z.record(z.string())`（= `Record<string, string>`）と意味を保存する置換は `z.record(z.string(), z.string())`。`z.any()` 値は `z.record(z.string(), z.any())`。
- 1 引数の残存は Value が `core.SomeType` デフォルトとなり `Record<string, unknown>` 汚染を生み、`unroll` / `validation` / `convertJson` などの下流へ TS2345 として波及する。
- 出力型は `$InferZodRecordOutput`。Key が non-partial（例 `ZodString`）なら出力は `Record<K, V>`（`v4/core/schemas.d.ts`）。

## usesSchema の型（ZodTypeAny 廃止）

- 非推奨 `z.ZodTypeAny` は廃止し `z.ZodType<string>` を使う。推論が `unknown` から `string` へ回復し、`decodePackageIdentifier` 等の型整合が戻る。
- classic `ZodType<out Output, out Input, out Internals>` は `out` 共変性注釈を持つため、`ZodString`（`$ZodStringInternals<string>`、output: string）は `z.ZodType<string>` に代入可能。
- ジェネリック `U extends z.ZodTypeAny = typeof defaultUsesSchema` 方式は「U could be instantiated with a different subtype」で不可（TS2322/TS2345）。具象型で宣言するのが正解。
- `AnyZodObject` は Zod 4 に存在しない（`v4/classic/compat.d.ts` 確認済み）。剥き出しの `z.ZodObject` はデフォルトジェネリックで有効。

## ZodError の変更（ランタイム潜伏バグ）

- Zod 4 の `ZodError` から `errors` が削除され `issues` へ移行。`format()` / `flatten()` / `isEmpty` / `addIssue` は非推奨（`z.treeifyError` 推奨）。
- `.errors` を直接参照するコードは tsc に出てこない形で機能しなくなる。`formatZodError` のようなエラー整形ヘルパーは `Array.isArray(error.issues)` ベースへ書き換えが必要。

## JSON Schema 生成（zod-to-json-schema 廃止）

- `zod-to-json-schema` は Zod 3 の `ZodType<any, ZodTypeDef, any>` 専用で、Zod 4 の `ZodObject` と非互換（TS2345）。`z.toJSONSchema()` へ移行する。
- 旧出力（`zodToJsonSchema(schema, { $refStrategy: "none", name: "ConfigYaml" })`）との完全一致を実証した組み合わせ:
  - `schema.meta({ id: "ConfigYaml" })`（`z.globalRegistry` へ登録、ルート定義を `#/definitions/ConfigYaml` として $def 抽出）
  - `z.toJSONSchema(schema, { target: "draft-7", reused: "inline", unrepresentable: "any" })`
  - 生成物 `schema/config-yaml-schema.json` は git 差分ゼロ、テスト成功。VS Code の `yaml.schemas` 登録経路への影響なし。
- オプション型 `ToJSONSchemaParams` の所在は `v4/core/to-json-schema.d.ts`（`target` / `unrepresentable` / `reused` / `io` / `cycles` / `override`）。`meta()` は classic `ZodType` のメソッドで `v4/classic/schemas.d.ts`、`toJSONSchema` の export は `v4/classic/external.d.ts`。

## TypeScript の教訓: never への絞り込みと潜伏デッドコード

- スキーマ推論が正確化すると（例 `uses: unknown` → `uses: string`）、かつて `unknown`/`any` 由来で通っていた防御的分岐が `typeof !== "string"` で `never` に絞り込まれ、プロパティ参照が TS2339 となる。
- ローカル変数に union 型（`string | Record<string, unknown>`）を注釈しても絞り込みは回復しない（初期型 `string` は union 全体へ拡大されない）。
- 正解は到達不能分岐の削除。別形式の `uses` を本当にサポートしたいなら `usesSchema` 側で `z.union([z.string(), z.object({ filePath: z.string() })])` のように正式定義する。

## 残存する次工程（core 側）

- `core/data/log.ts` に `AnyZodObject` が残存（Zod 4 に存在しない）。
- `core/package.json` は `"zod": "file:../packages/config-yaml/node_modules/zod"` で zod を共有参照しているため、config-yaml の zod バージョンが core の挙動にも直結する。
