---
name: ESLint type-checkedルールがTypeScriptの型契約に与える影響
copyright: © 2026 Schwarzemona All rights reserved.
---

# ESLint type-checkedルールがTypeScriptの型契約に与える影響

## 契約として async / Promise を持つコードでは async 除去が壊れる

- `@typescript-eslint/require-await` は「契約上 Promise を返さなければならない関数」を区別できない。本リポジトリは `IDE` / `IIdeMessenger` / `ContextProvider` / LLM / Tool 系が Promise 戻り値を契約として持っており、`async` は await が無くても契約の一部である。よって `async` 除去は型契約を壊す。
- `require-await` の suggestion は注釈まで書き換える（`async function* f(): AsyncGenerator` → `function* f(): Generator`）。mock stream を `for await` で消費するテストでは除去自体が不適切。
- 398 件を機械適用した実測で `tsc:check` が 552 件の型エラー（exit 2）になった。内訳は TS2345（契約不適合）/ TS2419（構築シグネチャ）/ TS2416（override 不適合）/ TS2322（`boolean`→`Promise<boolean>` 等）。398 件のうち 80 件は提案が注釈自体を書き換えて Promise 契約を破っていた。
- tsc エラーの位置は原因箇所と一致しないことがある。`core/context/providers/index.ts` は違反 0 件で型エラーのみ 30 件であり、`BUILTIN_CONTEXT_PROVIDERS` 配列のエントリで契約不適合が報告される。ファイル単位帰属の集計は過大評価になる。

## 型別名と interface の暗黙 index signature

- TypeScript は object literal の **type 別名**へ暗黙の index signature を与えるが、**interface には与えない**。`IMessenger` の `IProtocol` 制約はこの暗黙 index signature に依存するため、protocol 系別名を interface へ変換すると TS2344（`Index signature for type 'string' is missing`）になる。
- `@typescript-eslint/consistent-type-definitions` の既定は `prefer: "interfaces"`（type 別名を interface へ書き換える方向）。`prefer: "types"` へ反転させると既存 interface 全体が違反になる。

## private アクセスと dot-notation

- TypeScript の `private` 検査は括弧表記（`obj["member"]`）では通し、dot 表記（`obj.member`）では通さない。テストが private へ括弧表記でアクセスする慣習があり、`@typescript-eslint/dot-notation` の autofix はそれを壊す（TS2341）。

## void を宣言する protocol の戻り値

- `Core.invoke` の戻り値型は `ToCoreProtocol[T][1]` であり、戻り値を `void` 宣言する protocol エントリでは「型は void、実行時は Promise」になる。`extensions/vscode` の `commands.ts` の `await core.invoke("history/share", ...)` は await が例外伝播に必須であり、型側から直すには protocol の戻り値型を整理する別の作業を要する。
- `void this.core.invoke(...)` の `void` を除去できるのは、`no-floating-promises` が error のまま lint exit 0 で担保される。

## await の意味（microtask と generator）

- `await <void 式>` から `await` を外すと microtask の 1 tick が消える。内部で非同期に error を伝播するテストではそれが到達条件になっており、除去すると失敗する（`GeneratorReuseManager.vitest.ts` で実測）。
  - 解消定型: `await (async () => { ... })();` へ組み替える。反復そのものを await すれば microtask は保持され、`expect(...).not.toThrow()` を捨てる形で `no-confusing-void-expression` と `await-thenable` の両方を満たせる。
- `await <AsyncGenerator>` は generator 自体を通すだけで消費に影響しない。同期メソッドや同期プロパティへの `await` も同様に無意味で、`await-thenable` は `awaitConfirm` / `invalidPromiseAggregatorInput` として検出する。
- `for await...of` は同期 iterable（Promise 配列や `string[]`）に対しても JS としては正当（各要素が await される）。しかし `await-thenable` は `forAwaitOfNonAsyncIterable` で検出し、明示的な `for` + `await` への書き換えを要求する。
- `yield* []` は yield 文を追加する定型として有効だが、即座に throw する generator では throw のタイミングをずらす（テストで `onError` が呼ばれず失敗）。generator の例外専用ケースでは `require-yield` を `eslint-disable-next-line` で例外化する。

## autofix が安全とは限らない

- `@typescript-eslint/prefer-optional-chain` の autofix は連鎖全体のうち安全な一部だけを畳む（`candidate && candidate.oldNode && candidate.oldNode.type !== "program"` では最初の 2 項のみ）。全体を `?.` へ畳むと「nullish なら真」に反転する箇所が生まれるため、提案の適用範囲を diff で確認する必要がある。
- `@typescript-eslint/no-confusing-void-expression` の検出は 4 種（短縮アロー関数の本体 / 式内 void / `return void式` の 2 位置）。短縮アロー関数 156 件は形式上の変更で、`ignoreArrowShorthand: true` にするとそれだけ除外できる。
- `prefer-const` は cleanup クロージャへ宣言後に代入する変数で破綻する。`setTimeout` の settle が代入より先に発火し得る箇所へ `const` 直代入すると TDZ で `ReferenceError`（`extensions/vscode/src/webviewProtocol.ts` の `disposable` / `timeout` は `let` が正しい）。
- `no-useless-escape` は autofix を提供しない。文字クラスとリテラルの意味を読んで手動で外す。正規表現の文字クラスでは `[` `]` `^` `-` `\` 以外のエスケープは不要（`\]` はクラスを閉じないために必要）。`/` は文字クラス内ではエスケープ不要、クラス外では必要。
- `no-console` は suggestion（`Remove the console.log().`）を出す。

## 検出の重複

- `@typescript-eslint/restrict-template-expressions` は `@typescript-eslint/no-base-to-string` と検出が重複する。`no-base-to-string` 導入後、gui の `restrict-template-expressions` は 53 件 → 1 件へ激減した（実測）。
- `@typescript-eslint/no-redundant-type-constituents` の `errorTypeOverrides` は、意図的に壊れた TS サンプルであるテスト用フィクスチャ（`core/autocomplete/context/root-path-context/test/files/typescript/*.ts`）で大量に出る。実装の型設計問題とは分けて扱う。
- `@typescript-eslint/no-unsafe-enum-comparison` の messageId は `mismatchedCase`（switch の case が列挙型と不整合）と `mismatchedCondition`（enum と string の比較）。
- `@typescript-eslint/unbound-method` の `unboundWithoutThisAnnotation` は `this` を使わないメソッドでも出る。`this: void` 注釈で解消できるが、実測の大半はテスト mock。
- `@typescript-eslint/no-empty-function` は空のアロー関数・メソッド・constructor を `unexpected` として検出する。

## 型で安全を確認できる例

- `ContextItemUri` は `core/index.d.ts` にあり `type: ContextItemUriTypes`（`"file" | "url"`）・`value: string` がいずれも必須。`uri` 自体が optional なので `item.uri?.type` は「型があるときは必ず文字列」であり、`?.` 化で undefined 同士の比較が真になる危険はない。
- handlebars の型定義では `interface Statement extends Node {}` で union でないため `node.type` 比較では絞れない。AST 型はグローバル declare された `hbs.AST` にあり（`Handlebars.AST` には `helpers` しか無い）。`MustacheStatement.path` は `PathExpression | Literal` で `Literal` 側に `original` が無い（実行時は Literal にもある）。
- `vitest` の `vi.mock("<module>")` は factory を渡さないと**モジュール全体の automock**であり、個別に `mockImplementation` した関数以外は `undefined` を返す。テストが特定の関数の実装だけ差し替えている場合、同じモジュールの別の関数を本実装で使い始めると `undefined` になる（`sessionSlice.test.ts` で content が `"undefined..."` 化けた）。automock され得るモジュールの関数を新規に使い始める場合は、呼び出し側で型を先に絞る。

## 空ブロックとコメント

- ESLint の `no-empty` は「コメントを含むブロック」を違反としない。空ブロックの是正は `// noop` などの意図コメントでできる。
- `void _;` のような埋め草は `@typescript-eslint/no-meaningless-void-operator`（識別子 `_` への void を無意味とする）に抵触する。
