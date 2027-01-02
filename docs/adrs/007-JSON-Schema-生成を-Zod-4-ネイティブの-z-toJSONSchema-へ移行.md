# ADR 007: JSON Schema 生成を Zod 4 ネイティブの `z.toJSONSchema()` へ移行

## ステータス

受理済み

## コンテキスト

`config-yaml` の `generateJsonSchema.ts` は devDep `zod-to-json-schema@^3.25.2` を使っていたが、このライブラリは Zod 3 の `ZodType<any, ZodTypeDef, any>` を要求し、Zod 4 の `ZodObject` と非互換で TS2345 を起こす。生成物 `schema/config-yaml-schema.json` は `extensions/vscode` の `yaml.schemas` 登録（`activation/activate.ts`）で消費されるため、出力形状の変更は YAML 言語機能の破損リスクを伴う。

## 決定

`zod-to-json-schema` 依存を package.json から除去し、`src/scripts/generateJsonSchema.ts` を Zod 4 ネイティブの `z.toJSONSchema()` へ書き換える。既存出力（`$ref: "#/definitions/ConfigYaml"` + `definitions`、`$refStrategy: "none"` 相当の完全 inline）を模倣するため以下の設定を採用する:

```typescript config-yaml/src/scripts/generateJsonSchema.ts
configYamlSchema.meta({ id: "ConfigYaml" });
const jsonSchema = z.toJSONSchema(configYamlSchema, {
  target: "draft-7",
  reused: "inline",
  unrepresentable: "any",
});
```

## 結果

- プラス: 生成物は既存ファイルと完全一致（`npm run generate-schema` 再生成後に git 差分ゼロ、テスト成功）。VS Code 側の YAML スキーマ登録経路は無傷。外部ライブラリ依存が 1 つ減り、Zod 4 一本の構成となった。
- マイナス: 旧ライブラリとの細部の等価性は全オプション（`io` / `cycles` / `override` 等）について検証済みではない。`unrepresentable: "any"` は未表現型（custom refinement 等）を暗黙的に `{}` へ変換してしまうため、将来スキーマへ refinement や変換を追加する際は出力の意図しない緩さに注意が必要。
- 参考: オプション定義は `node_modules/zod/v4/core/to-json-schema.d.ts`、`meta()` は classic `ZodType`、`toJSONSchema` の export は `v4/classic/external.d.ts`。
