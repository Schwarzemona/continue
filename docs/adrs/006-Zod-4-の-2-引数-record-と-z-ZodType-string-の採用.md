# ADR 006: Zod 4 の 2 引数 record と `z.ZodType<string>` の採用

## ステータス

受理済み

## コンテキスト

`@continuedev/config-yaml` の Zod 4（4.6.7）移行後、Codemod が残した型エラーが消えなかった。根本原因は 2 つに集約される:

1. Zod 4 では 1 引数版 `z.record(z.string())` が禁止され、Value が `core.SomeType` デフォルトの `Record<string, unknown>` として推論される。これが `unroll` / `validation` / `mcp/convertJson` へ TS2345（`Record<string, unknown>` ≠ `Record<string, string>`）として連鎖的に波及している。
2. `blockItemWrapperSchema` / `blockOrSchema` の `usesSchema: z.ZodTypeAny`（非推奨）により `uses` の出力が `unknown` となり、`decodePackageIdentifier(unrolledBlock.uses)` 等で TS18046/TS2345 を誘発している。

## 決定

- すべての 1 引数 `z.record(...)` を 2 引数版へ置換する。値が文字列の箇所は `z.record(z.string(), z.string())`、`z.any()` 値の箇所は `z.record(z.string(), z.any())` とし、Zod 3 における意味論を厳密に保存する。
- `usesSchema` のパラメータ型は非推奨の `z.ZodTypeAny` ではなく具象型 `z.ZodType<string>` を採用する。ジェネリックで緩衝する方式（`U extends z.ZodTypeAny` 既定値付き）は「U could be instantiated with a different subtype」エラーとなるため採用しない。

## 結果

- プラス: `Record<string, unknown>` 汚染の連鎖がスキーマ層の一箇所で解消され、`unroll` / `validation` / `convertJson` の型エラーが連鎖的に消滅した。`uses` の推論が `string` へ回復し、ビルドが通り、jest テストも全て成功した。非推奨 API（`ZodTypeAny`）が config-yaml から排除された。
- マイナス: 推論の正確化により、かつて `unknown` 由来で潜伏していた到達不能防御分岐（`filePath` 分岐）が TS2339 として顕在化し、削除する追加修正を要した。union 型注釈で型を救済する試みは失敗した。
- 未解決: 同じ性質の残存（`AnyZodObject` 等）が `core/data/log.ts` に存在し、core 側の zod4 移行が別工程として残る。core は `file:` 参照で config-yaml の zod を共有するため、バージョンの整合性管理が重要である。
