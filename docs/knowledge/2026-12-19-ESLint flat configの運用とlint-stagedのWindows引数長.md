---
name: ESLint flat configの運用とlint-stagedのWindows引数長
copyright: © 2026 Schwarzemona All rights reserved.
---

# ESLint flat configの運用とlint-stagedのWindows引数長

## config の形式と発見

- ESLint 10 は eslintrc 形式を撤去済みで、flat config のみ。`.eslintrc.*` は移行の歴史としてのみ意味を持つ。
- ESLint の既定 config 探索順は `eslint.config.js` → `.mjs` → `.cjs` → `.ts`。`.mjs` は自動発見される。
- `tseslint.config()` は typescript-eslint 8.75.0 で非推奨（`@deprecated ESLint core now provides this functionality via defineConfig()`）。置き換え先は `import { defineConfig } from "eslint/config"`（`eslint@10.17.0` の `lib/config-api.js` が `@eslint/config-helpers` の `defineConfig` を再エクスポート）。
- `package.json` に `type` が無い（CJS）パッケージでは `export default` に `.mjs` が必須。`.js` へリネームしても Node のモジュール構文検出（Node 22.7+ で既定有効）が ESM として再解釈するため lint は通るが、`MODULE_TYPELESS_PACKAGE_JSON` 警告が毎回 stderr に出る。`type: "module"` 化は拡張機能のランタイム（CJS）を壊すため採れない。
- `--max-warnings 0` は ESLint の警告数を数える。Node の stderr 警告は数えないので exit は 0 のまま。
- ESLint config のコメントは行コメント `//` を限定使用する。ブロックコメント内に `src/**/*.ts` のような glob を書くと `*/` でコメントが閉じ、後続行が構文エラーになる（実際に 11 件の TS 診断が発生）。
- 設定内のルール解決に失敗すると config 読み込み段階で `TypeError` を投げ、lint 自体が走らない（`--format json` の出力が空になり後続の `JSON.parse` が `Unexpected end of JSON input` で落ちる）。例: `no-for-in-array` は base ルールに存在せず、`@typescript-eslint/no-for-in-array` が正しい。

## 依存宣言の原則

- ESLint config が import するプラグイン・パーサ・`globals` は、すべてそのパッケージの devDependencies に宣言する。hoisting への依存は禁止。
  - 根拠: 宣言漏れは他パッケージの削除で静かに壊れる。gui の `globals` はルートの `eslint-plugin-import` の推移依存として hoisting されており、削除で消えて `ERR_MODULE_NOT_FOUND`（exit 2）になった。
- `typescript-eslint@8.75.0` は `@typescript-eslint/parser` / `@typescript-eslint/eslint-plugin` / `@typescript-eslint/typescript-estree` / `@typescript-eslint/utils` を **exact バージョンの direct dependencies** として持つ。メタパッケージ 1 本だけの宣言で足り、個別宣言は不要。
  - peer: `eslint ^8.57.0 || ^9 || ^10` / `typescript >=4.8.4 <6.1.0`。
- `eslint-plugin-import@2.32.0` の peer 依存は `eslint ^2 || … || ^9` で ESLint ^10 と衝突し、`npm install` が ERESOLVE で失敗する。ESLint 10 対応が必要なら `eslint-plugin-import-x@4.20.3`（peer `^8.57 || ^9 || ^10`）。
- ルート `package.json` に `eslint` が宣言されていないと peer チェックが働かず、ルートにしか存在しない依存が生まれる。
- TS プロジェクトで `eslint:recommended` を素で有効化すると base の `no-unused-vars` / `no-undef` が誤検出する（vscode で 370 / 154 件）。base 版を off にし `@typescript-eslint` 版へ置き換える定型が必須。

## 計測の実務

- 本設定を変えずに候補ルールを計測するには `<pkg>/eslint.probe.config.mjs` を一時作成し、本設定を `import` した上で `rules` を上書きし `-c` で使う。
- プローブ側にも `plugins: { "@typescript-eslint": tseslint.plugin }` を**同じ config オブジェクト内**へ持たせないと `could not find plugin "@typescript-eslint"` で exit 2 になる（別オブジェクトの plugins はルール指定へ継承されない）。
- JSON をファイルへ書くのは `--format json -o <file>`。`npx eslint --format json 2>&1 | Out-File` は `npm notice` 行が混入して `JSON.parse` が失敗する。
- autofix 件数は message の `fix` 有無で数えられる。suggestion（`--fix` では適用されないもの）は `--format json` の `suggestions[].fix.range`（文字オフセット）から差分を取り出せる。
- ルールを追加直後に違反 0 件と出ることがある（`no-unnecessary-type-assertion` で実測）。`eslint --print-config` では有効と確認でき、一時ファイルではルールが動作するため、パーサ設定ではなく検出タイミングの問題。他のルールを追加して再実行すると正しく検出した。
- `gui` には `lint:fix` スクリプトが無い（`lint` は `eslint --max-warnings 0` でパスを取らず、`npm run lint -- <file>` で対象を絞る設計）。自動修正は `npx eslint --fix .` を直接実行する。
- core の複雑度閾値で `max-nested-callbacks` を 4→3 にすると 215 件。Promise `.then` 連鎖が主因で、他の閾値より桁違いに高い。

## Windows と pre-commit hook

- `lint-staged@17.7.0` は README 上「Windows で 8192 文字制限を避けるため staged files を chunk する」とされるが、456 ファイル規模では chunk が不十分で `prettier --write` の spawn が `The command line is too long.`（exit 1）で失敗する。`--max-arg-length <n>` で縮小でき、3000 指定で 14 chunk 全通過を実測。
- `git commit -m` は stage 済み変更をコミットするだけで自動 stage はしない。lint-staged は staged ファイルに作用するので、巨大コミットでは `git add -A` → hook の順が必須。
- `git status` ではリネームが `D 旧パス` + `?? 新パス` の形で出る。リネームとして記録するには `git add -A` で stage する。
- `scripts/fork-notice.mjs` は `git diff --name-status` の `A` / `D` / `R` を added / deleted / renamed バケットへ分ける。ファイル削除もリネームも `FORK_CHANGES.md` へ自動記録される。
- 456 ファイル規模では `fork:notice:precommit` が `warning: exhaustive rename detection was skipped due to too many files`（`diff.renameLimit >= 1680` 示唆）を出すが出力は成功する。
- core / gui / vscode の tsconfig・lint スクリプトは eslint config のパスを参照していない。旧パスを掲載するのは生成物 `FORK_CHANGES.md` だけで、`fork:notice:precommit` の再生成が追従する。
