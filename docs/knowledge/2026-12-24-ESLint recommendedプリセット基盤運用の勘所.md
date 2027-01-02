---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ESLint recommended プリセット基盤運用の勘所

ESLint 10.17 / typescript-eslint 8.77 / @eslint/js 10.0.1 / @eslint-react 5.30.9 で実測した事実。

## 依存宣言

- `@eslint/js` は eslint の推移依存として hoisting されるが版がずれる。core では `adf-to-md → eslint-config-nodebb → eslint@8.57.1` 経由の **v8.57.1** がトップレベルにあり、ESLint 10 構成で v8 の recommended を読む事故になった。flat config で recommended を読むなら `@eslint/js` を直接 devDependency に宣言する（2026-12-19「依存宣言の原則」の続項）

## プリセットの形

- `tseslint.configs.recommended` は**配列**。flat config へ入れるにはスプレッド必須（`...tseslint.configs.recommended`）。スプレッドしないと「Unexpected array」
- `@eslint-react` の `reactPlugin.configs.recommended`（v5.30.9）は**単一 config オブジェクト**。スプレッドすると「not iterable」
- `js.configs.recommended` と tseslint recommended は別系統で、tseslint 側は base の `no-unused-vars`/`no-undef` を off にし `@typescript-eslint` 版へ置き換える

## ESLint 10 の recommended の中身

- ESLint 9 までに無かった新ルールを含む: `no-useless-assignment`、`preserve-caught-error`、`no-unassigned-vars`、`no-constant-binary-expression`。置き換え直後の本リポジトリで core 47 件のうち 28 件がこの2つ（no-useless-assignment 17 / preserve-caught-error 11）
- `no-shadow` は recommended に含まれない（明示しないと無効）

## プリセットルールのオプション

- `@typescript-eslint/no-unused-vars` のプリセット既定には `_` 接頭辞除外が無い。本リポジトリの「`_` は意図的未使用」慣習で削除すると core 253 / gui 69 / vscode 64（計386）の新規違反。慣習を使う限りオプション明示は必須
- `@typescript-eslint/ban-ts-comment` は、JS/設定ファイルの**コメント行頭が `@ts-` で始まるだけ**（説明文であっても）検出する。config 内コメントは「ts-ignore」等 @ なし表記で行頭を避ける

## プラグインのプレフィックスと disable コメント

- `@eslint-react` の recommended は `@eslint-react/` プレフィックスで rules を有効化する。ソース内の `eslint-disable` コメントが別プレフィックス（`react/`）だと、(a) 抑制が効かず違反が残り、(b) 「Unused eslint-disable directive」警告になる（gui 27 件実測）。ESLint 9+ は unused disable directive を既定 warn で報告する
- 同一プラグインを 2 つのキー（`react` と `@eslint-react`）で登録した混成 config では、検出件数・報告行がプリセット単独登録と食い違った（gui react 群で実測差。`--print-config` で解決結果を照合して切り分けた）

## recommendedTypeChecked（型情報プリセット）

- JS 系ファイル（`eslint.config.mjs` 等）にも型情報ルールが適用され「You have used a rule which requires type information」で abort する。JS 側へ `...tseslint.configs.disableTypeChecked` が必要
- 影響は巨大（実測 core +2000 / gui +897 / vscode +510）。`no-unsafe-*` 群と `require-await` が主体で、`no-explicit-any` のファイル単位除外（any 宣言の許容）と設計思想が正面衝突する（除外リストは「宣言」を許すが `no-unsafe-*` は「使用」を報告するため）
- 導入すると plain recommended + 明示15ルールのうち13本は包含される。`dot-notation` と `prefer-optional-chain` は strict-type-checked 群なので残す必要がある

## 運用の補足

- vendored ファイル（`llm/llamaTokenizer.js/.mjs`）は no-undef が構造的に解消不能なので ignores へ
- CommonJS 設定ファイル（`tailwind.config.cjs` 等）の `require()` は正規なので `**/*.cjs` に限り `@typescript-eslint/no-require-imports` を off
