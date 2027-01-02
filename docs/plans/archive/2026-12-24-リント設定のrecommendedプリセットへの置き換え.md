---
name: リント設定のrecommendedプリセットへの置き換え
copyright: © 2026 Schwarzemona All rights reserved.
---

# リント設定のrecommendedプリセットへの置き換え

## テーマの目的

core / gui / extensions/vscode の eslint.config.mjs を、ルール単位の手動列挙から recommended プリセット基盤へ置き換える。プリセットの warn 既定値は昇格せず warn のまま尊重する。既存ソースの違反修正は本テーマの範囲外（設定ファイルの置き換えのみ）。

## テーマのコンテキスト

- ADR 033 は「lint 合格条件=エラー0・警告0」。過去テーマ「リントエラー」(2026-11-30) で recommended 群の暗黙有効化により 2000 件超の違反が露出し、移行前厳格さへ戻した経緯がある
- ユーザーの指摘: 「リコメンドの warn 既定値すら error に昇格している」点はプリセットの意味と相容れない
- 事前実測（preset+既存設定、2026-12-23 頃）: core 47 error / gui 20 error + 217 warn / vscode 8 error。core の 24 件は vendored llamaTokenizer の no-undef、2 件は eslint.config.mjs 自身のコメント誤検出

## テーマの作業計画

1. gui / extensions/vscode に @eslint/js を devDependency として追加（core は解決済みだが明示化）
2. 3つの eslint.config.mjs を「プリセット + 追加ルール（型情報使用群・カスタムオプション・プロジェクト固有）」へ書き換え
3. 設定内の補足: llamaTokenizer.js/.mjs を ignores、.cjs の no-require-imports を off、設定ファイルコメント行頭の @ts- 表記を回避表現へ
4. 各パッケージで npm run lint を実行し、置き換え後の違反数を報告（合格与否はユーザーの判断材料）

## テーマでの問題

- 置き換え後のリントは3パッケージすべて不合格（exit 1）。ソース側の違反解消は本テーマの範囲外のため意図的
- gui のソースコード 27 箇所の `// eslint-disable-next-line react/...` コメントは旧 `react/` エイリアス由来のルール名で、recommended プリセットが有効化する `@eslint-react/...` プレフィックスと一致しない。結果、(a) 抑制が効かず違反が残り、(b) 「Unused eslint-disable directive」警告 27 件が発生する
- 事前推定（preset+旧設定の混成 config で実測した core 47 / gui 20+217 / vscode 8）と最終実測が異なる。旧設定が残していた `react: reactPlugin` 登録経由で `react/` プレフィックスのルールが同時に有効だった混成時の計測が、同一プラグインの二重登録（`react` と `@eslint-react`）と干渉していた可能性が高い。最終設定での実測が再現安定（gui 12/66 を2回実行で一致）
- ADR 033（エラー0・警告0が合格）と package.json の `--max-warnings 0` は、プリセットの warn 既定値（gui の @eslint-react 群 39 件）と正面衝突する。ADR の改訂はユーザーの判断待ち

## 問題に対し試行したこと

- `@eslint/js` が gui / extensions/vscode の直接依存でなく、core も `adf-to-md → eslint-config-nodebb → eslint@8` の推移依存で v8.57.1 がトップレベルに hoisting されていた。3パッケージに `@eslint/js@^10` を devDependency として明示追加し、ESLint 10 系の recommended を正しい版で読むようにした
- gui で `@eslint-react` の検出数が混成時と最終で食い違ったため、`--print-config` で設定解決レベルを検証。最終設定では recommended 65 ルールが全てプリセット既定の深刻度（error/warn）で有効であることを確認
- 設定ファイル自身のコメント行頭にある `@ts-ignore` 等の表記は ban-ts-comment の誤検出対象になるため、「ts-ignore ディレクティブ」等の表現へ書き換えた
- vendored な `llm/llamaTokenizer.js/.mjs`（no-undef 24件が構造的に解消不能）を ignores へ追加。CommonJS 設定ファイル（tailwind.config.cjs 等）の `require()` は正規のため `**/*.cjs` の `no-require-imports` を off

## 結果（最終実測）

| 対象              | error | warn | 備考                                                                                                                 |
| ----------------- | ----- | ---- | -------------------------------------------------------------------------------------------------------------------- |
| core              | 47    | 0    | 31ファイルに分散。ESLint 10 の新 rules（no-useless-assignment 17、preserve-caught-error 11）が新規                   |
| gui               | 12    | 66   | warn のうち 27 は `react/` プレフィックスの disable コメントの Unused directive。実質 warn は @eslint-react 群 39 件 |
| extensions/vscode | 13    | 0    | no-require-imports 4、no-useless-assignment 2、no-unsafe-function-type 2、preserve-caught-error 2 など               |

## このテーマで分かった情報(ナレッジ候補)

- `@eslint/js` は eslint の推移依存として hoisting されるが、版がずれる（core では v8 が混入）。flat config で recommended を読むなら直接 devDependency にすべき
- ESLint 10 の recommended には ESLint 9 になかった `no-useless-assignment` / `preserve-caught-error` / `no-unassigned-vars` / `no-constant-binary-expression` が含まれる
- `@eslint-react/eslint-plugin` の recommended は `@eslint-react/` プレフィックスで rules を有効化する。ソース内の `eslint-disable` コメントが別プレフィックス（`react/`）だと抑制もされず Unused directive 警告にもなる
- ban-ts-comment は JS/設定ファイルのコメント中行頭が `@ts-` で始まるだけ（説明文でも）検出される
- reactPlugin.configs.recommended は配列でなく単一 config オブジェクト（v5.30.9）。spread すると「not iterable」

## このテーマで新しく決めたこと(ADR候補)

- recommended プリセット（js + tseslint の plain recommended、gui は @eslint-react recommended も）を基盤とし、深刻度はプリセット既定に従う。warn を error へ昇格しない
- 型情報を使う recommended-type-checked 群（no-floating-promises 等15ルール）のみをルール単位で明示有効化する
- 固有名義で残すのは `no-explicit-any` のファイル単位除外と gui の `no-barrel-files` のみ
- 「リントルールは recommended + 型情報使用群のみ」という最小構成方針。stricter ポリシー（ban-ts-comment の理由コメント必須、サイズ上限、eqeqeq、no-negated-condition、no-throw-literal、no-shadow、stylistic/strict 系）は手放す
- ただしプリセットルールのオプションとしての `no-unused-vars` の `_` 接頭辞除外は保持（削除すると core 253 / gui 69 / vscode 64 の新規違反となり慣習と両立しない）
- 削除したサイズ上限ルールに対応する `eslint-disable` コメント 3 行（core.ts の max-lines-per-function、DocsService.ts の complexity、autocompleteContextFetching.ts の max-params）をソースから削除した

## 最終構成適用後の実測（2026-12-23）

| 対象              | error | warn | 備考                                                                                         |
| ----------------- | ----- | ---- | -------------------------------------------------------------------------------------------- |
| core              | 47    | 0    | Unused directive 警告 3 件はソース削除で解消済み                                             |
| gui               | 12    | 66   | warn 27 は `react/` プレフィックス disable コメントの Unused directive（次テーマでリネーム） |
| extensions/vscode | 13    | 0    |                                                                                              |

## 参照（完了時追記 2026-12-24）

- ADR: `.continue/adrs/085-lint-config-based-on-recommended-preset.md`（設定構成に限り ADR 033 の前提を置き換え。合格条件 `--max-warnings 0` の行方は未決着で追う ADR の対象）
- ナレッジ: `.continue/knowledge/2026-12-24-ESLint recommendedプリセット基盤運用の勘所.md`
- コミット: `76284abbb` refactor(lint): eslint config を recommended プリセット基盤へ置き換え
- 次テーマ: 「リントチェックの段階的厳格化」ステージ 2「plain recommended のエラー解消」（error 72 件）
