---
name: CLIのcore参照はdist型解決のためcoreビルドが先行必須
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLIのcore参照はdist型解決のためcoreビルドが先行必須

`extensions/cli/tsconfig.json` の `paths` が core を **ビルド成果物**へ固定している。

```json
"paths": {
  "core/*": ["../../core/dist/*"],
  "core": ["../../core/dist/index.js"],
  "src/*": ["./src/*"]
}
```

## 影響（はまりどころ）

- core へ新規ファイル（例 `core/util/compactionCutoff.ts`）を足すと、`cd extensions/cli && npm run typecheck` は `dist/util/compactionCutoff.d.ts` が無いうちは**core の TS ソースを program へ取り込んで**大量の型エラーを出す（`Cannot find module '..'`、core 側の `.vitest.ts` まで検査に入る等）。症状は CLI 側のコードミスに見えるが原因は未ビルド
- 手順は必ず `cd core && npm run build`（`tsc -p ./tsconfig.npm.json`、`core/dist` を再生成）→ CLI の `npm run typecheck`。core を触ったセッションでは型チェック・テストの前に core ビルドを挟む
- core の `npm run build` は `tsc -p ./tsconfig.npm.json` のため、core 側に型エラーが残っていると dist が更新されない（dist が古いまま＝前セッションの型が残って見え、CLI 側で誤解を招く）。先に core の `npm run tsc:check` を通す

## 型チェック・テストのコマンド名の違い

| ディレクトリ      | 型チェック                                  | テスト                                                              |
| ----------------- | ------------------------------------------- | ------------------------------------------------------------------- |
| `core/`           | `npm run tsc:check`（`tsc -p ./ --noEmit`） | `npm test`（`vitest run`、収集は `**/*.vitest.ts`）                 |
| `extensions/cli/` | `npm run typecheck`（`tsc --noEmit`）       | `npm test`（`vitest run`、収集は `*.test.ts`）                      |
| `gui/`            | `npm run tsc:check`                         | `npm test`（`vitest run`、既定の `*.test.ts` / `*.spec.ts` を収集） |

- core の `vitest.config.ts` は `include: ["**/*.vitest.ts"]`。core に `.test.ts` を置いても収集されない。新規テストは `foo.vitest.ts`（gui から移設したテストも同名へ変更が必要）。CLI / gui は `include` 未指定で vitest 既定（`*.test.ts` / `*.spec.ts`）なので、`.vitest.ts` は収集外
- API キーを使うテストは `IGNORE_API_KEY_TESTS=true` で除外する

## 関連する lint / 整形の仕様

- `extensions/cli/eslint.config.mjs` は `js.configs.recommended` + `tseslint.configs.recommended`（型情報を使う preset ではない）を基盤に、型依存ルールを個別列挙している。列挙例: `only-throw-error`（`throw` は `Error` instance のみ）、`no-non-null-assertion`（src では error）、`prefer-nullish-coalescing`（`ignorePrimitives` で string/number/boolean を除外）、`complexity` max 36 / `max-lines-per-function` max 500
- preset 由来で有効なもの: `@typescript-eslint/no-useless-assignment`（`npx eslint --print-config src/compaction.ts` で確認）。try の前後で必ず再代入される宣言は初期値を書くと error。`let summary: string;` + catch で throw の形が正
- テストファイル（`src/**/*.test.ts` 等）は `dot-notation` / `no-explicit-any` / `unbound-method` / `no-non-null-assertion` / `require-await` / `no-misused-promises` / サイズ系が off。テストで `!` を使うのは規約内
- import の並び順は強制されない（eslint に `import/order` 系なし、prettier にも並び替えプラグインなし）。整形式は `.prettierrc`（tabWidth 2 / double quote / trailingComma all）
- 整形はルートで `npx prettier --write <files>` → `npm run format:check`
