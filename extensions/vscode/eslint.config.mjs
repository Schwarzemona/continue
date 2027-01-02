import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

// `files` を src 配下の .ts に絞っている理由: 対象をリポジトリ全体に広げると
// 型解決がヒープ不足で異常終了するため（2026-12-17 実測: `eslint .` は exit 134、
// `eslint src` は exit 0）。`npm run lint` は `eslint src` を実行する。
export default defineConfig(
  // recommended プリセットを基盤とする。深刻度はプリセット既定に従い、warn は warn のまま
  // 尊重する（かつて ADR 033 に合わせて warn を error へ昇格したが、プリセットの warn
  // 既定値を昇格させるのはプリセットの意味と相容れないため、既定へ戻す）。
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.ts"],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        project: "./tsconfig.json",
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      // recommended-type-checked 群: 型情報を使うため plain recommended プリセットには
      // 含まれない。ルール単位の明示有効化を継続する。
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/no-unnecessary-type-assertion": "error",
      // 非 null アサーション (`!`) は型システムへの手動断言であり、null 可能性を型へ
      // 反映させない。recommended プリセットは本ルールを有効化しない（v8.77 実測:
      // `--print-config` に未収録）ため、ルール単位で明示する。
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/prefer-optional-chain": "error",
      "@typescript-eslint/prefer-nullish-coalescing": [
        "error",
        {
          // 文字列・数値・boolean は falsy と nullish が異なるため、
          // `||` を `??` へ機械的に置き換えると挙動が変わる。型が object/array の
          // nullish フォールバックだけを指摘させる。
          ignorePrimitives: {
            bigint: true,
            boolean: true,
            number: true,
            string: true,
          },
          // 混在論理式は `??` と `&&`/`||` の括弧設計が必要で、提案が挙動を保証しない。
          ignoreMixedLogicalExpressions: true,
          // 三項は falsy チェックと nullish チェックの意図を判別できない。
          ignoreTernaryTests: true,
        },
      ],
      "@typescript-eslint/dot-notation": "error",
      "@typescript-eslint/prefer-reduce-type-parameter": "error",
      "@typescript-eslint/prefer-includes": "error",
      "@typescript-eslint/return-await": "error",
      "@typescript-eslint/no-confusing-void-expression": "error",
      "@typescript-eslint/await-thenable": "error",
      "@typescript-eslint/no-base-to-string": "error",
      // テンプレートリテラルの暗黙文字列化は "[object Object]" や "undefined" を
      // 表示・ログへ混ぜる。string でない値は getErrorMessage() / String() / 明示的な
      // フィールド参照で文字列化する。選択肢は recommended-type-checked のプリセット
      // 既定と同じで、意味のある文字列化だけ許容する:
      // - Error / URL / URLSearchParams は toString が意味を持つ型。
      // - number / boolean / nullish / RegExp / any は文字列化の表現が定まる
      //   (any は no-explicit-any のスコープ off ファイル由来)。
      "@typescript-eslint/restrict-template-expressions": [
        "error",
        {
          allow: [{ name: ["Error", "URL", "URLSearchParams"], from: "lib" }],
          allowAny: true,
          allowBoolean: true,
          allowNullish: true,
          allowNumber: true,
          allowRegExp: true,
        },
      ],
      "@typescript-eslint/no-unsafe-enum-comparison": "error",
      "@typescript-eslint/no-redundant-type-constituents": "error",
      "@typescript-eslint/no-for-in-array": "error",
      "@typescript-eslint/unbound-method": "error",
      // recommended-type-checked のうち未採用だった群。2026-12-26 実測は 5 ルールで 0 件、
      // `prefer-promise-reject-errors` のみ 4 件（reject 理由が文字列 / unknown）。
      // `require-await` は同一計測で vscode 61 件（3 pkg 計 428 件）あり、await 除去は
      // microtask の段数を変えるためあなた様の判断待ちとし、ここでは有効化しない。
      "@typescript-eslint/no-array-delete": "error",
      "@typescript-eslint/no-duplicate-type-constituents": "error",
      "@typescript-eslint/no-implied-eval": "error",
      "@typescript-eslint/only-throw-error": "error",
      "@typescript-eslint/prefer-promise-reject-errors": "error",
      "@typescript-eslint/restrict-plus-operands": "error",
      // async なのに await を含まない関数を指摘する。2026-12-27 実測 61 件（11 件はテスト由来）。
      // ルールの suggestion は `async` 除去と同時に戻り値注釈を `Promise<T>` → `T` へ書き換える
      // ため適用せず、本番は「async 除去 + 戻り値を `Promise.resolve()`」で型契約を保つ定型で是正する。
      "@typescript-eslint/require-await": "error",

      // 型情報で「不要」と判定できる式・引数・比較を指摘する群。冗長な書き方を
      // 残すと、意図があるのか単なる書き残しなのか読み手が判断できない。
      // 2027-01-01 実測は core 22 件 / gui 10 件 / cli 12 件 / vscode 6 件で、全件是正済み。
      "@typescript-eslint/no-unnecessary-boolean-literal-compare": "error",
      "@typescript-eslint/no-unnecessary-template-expression": "error",
      "@typescript-eslint/no-unnecessary-type-arguments": "error",
      "@typescript-eslint/no-useless-default-assignment": "error",
      "@typescript-eslint/prefer-find": "error",
      "@typescript-eslint/prefer-string-starts-ends-with": "error",

      // union 型の switch でケース漏れを指摘する。新しいメンバーが増えたときに
      // default へ黙って落ちるのではなく、処理するかどうかを明示させる。
      // 2027-01-01 実測は全11configで41件（ここでは7件）で、全件是正済み。
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      // `import { type X }` だけの import は実行時に副作用 import として残る。
      // 型だけなら `import type` と書いて実行時依存がないことを明示する。
      // 2027-01-01 実測は全11configで18件（ここでは2件）で、全件是正済み。
      "@typescript-eslint/no-import-type-side-effects": "error",
      // 暗黙の型変換を伴う等値比較を禁止する。ただし `== null` は
      // null / undefined をまとめて判定する慣習として許容する。
      // 2027-01-01 実測は全11configで12件（ここでは0件）で、全件是正済み。
      eqeqeq: ["error", "always", { null: "ignore" }],
      // 以下3件は 2027-01-01 実測で全11configとも違反0件のため、
      // 将来の混入を防ぐロックインとして有効化する。
      "@typescript-eslint/no-useless-empty-export": "error",
      "@typescript-eslint/no-mixed-enums": "error",
      "no-var": "error",

      // コンストラクタ外で代入されない private フィールドは readonly と明示し、
      // 「変わらないもの」と「変わるもの」を型で区別する。
      // 2027-01-01 実測は全11configで187件（ここでは68件）で、全件是正済み。
      "@typescript-eslint/prefer-readonly": "error",
      // 外側スコープの変数を同名で覆う宣言は、どちらを指すか読み手が
      // 追いにくく、取り違えの温床になるため禁止する。
      // 2027-01-01 実測は全11configで50件（ここでは0件）で、全件是正済み。
      "@typescript-eslint/no-shadow": "error",
      // `String.match` は global フラグで戻り値の形が変わる。
      // キャプチャ取得は `RegExp.exec` に統一して意図を明示する。
      // 2027-01-01 実測は全11configで45件（ここでは1件）で、全件是正済み。
      "@typescript-eslint/prefer-regexp-exec": "error",
      // 以下7件は 2027-01-01 実測で全11configとも違反0件のため、
      // 将来の混入を防ぐロックインとして有効化する。
      "@typescript-eslint/no-confusing-non-null-assertion": "error",
      "@typescript-eslint/no-unnecessary-qualifier": "error",
      "@typescript-eslint/prefer-return-this-type": "error",
      "@typescript-eslint/no-unsafe-unary-minus": "error",
      "@typescript-eslint/prefer-literal-enum-member": "error",
      "@typescript-eslint/no-duplicate-enum-values": "error",
      "prefer-object-spread": "error",

      // 型だけの import は `import type` と明示し、実行時依存と型依存を
      // 区別する。値として使うものまで型化しないよう autofix 差分を確認した。
      // 2027-01-01 実測は全11configで335件（ここでは0件）で、全件是正済み。
      "@typescript-eslint/consistent-type-imports": "error",
      // 配列型はコードベースの多数派である `T[]` 形式に統一する
      // （`Array<T>` は86箇所、`T[]` は約3000箇所。複合型でも `T[]` が多数派のため
      // array-simple ではなく array を選ぶ）。
      // 2027-01-01 実測は全11configで50件（ここでは5件）で、全件是正済み。
      "@typescript-eslint/array-type": ["error", { default: "array" }],
      // インデックス型はコードベースの多数派である `Record<K, V>` 形式に統一する
      // （Record は388箇所、index signature は73箇所）。
      // 2027-01-01 実測は全11configで48件（ここでは3件）で、全件是正済み。
      "@typescript-eslint/consistent-indexed-object-style": ["error", "record"],
      // ジェネリック型引数はコンストラクタ側ではなく変数側の型注釈に置く。
      // 2027-01-01 実測は全11configで5件（ここでは0件）で、全件是正済み。
      "@typescript-eslint/consistent-generic-constructors": "error",
      // 型だけの再 export は `export type` と明示する。
      // 2027-01-01 実測は全11configで3件（ここでは0件）で、全件是正済み。
      "@typescript-eslint/consistent-type-exports": "error",

      // any 経由の代入・メンバーアクセス・呼び出し・引数・戻り値は、型検査を
      // 素通りして実行時エラーになるため禁止する。外部境界では unknown で
      // 受けて型ガードで検証する。テストは mock 前提のため下の上書きで off。
      // 2027-01-02 実測は vscode の本番で125件で、全件是正済み。
      "@typescript-eslint/no-unsafe-assignment": "error",
      "@typescript-eslint/no-unsafe-member-access": "error",
      "@typescript-eslint/no-unsafe-call": "error",
      "@typescript-eslint/no-unsafe-argument": "error",
      "@typescript-eslint/no-unsafe-return": "error",
      // 条件式は boolean だけを許し、文字列の空・数値の 0・nullish の
      // 取り違えを明示させる（オプションは既定のまま全て厳格）。
      // 2027-01-02 実測は vscode で146件で、全件是正済み。
      "@typescript-eslint/strict-boolean-expressions": "error",
      // 型の上で到達不能な条件・optional chain は、型と実装のどちらかが
      // ずれている兆候のため残さない。VSCode API や外部入力の防御として
      // 必要な箇所は型を unknown 化して検証するか、理由付きで個別に許容する。
      // 2027-01-02 実測は vscode で73件で、全件是正済み。
      "@typescript-eslint/no-unnecessary-condition": "error",

      // 未使用の変数・引数・catch 引数・型パラメータを検出する。
      // `_` 接頭辞は「意図的な未使用」（VS Code API 契約で必要なプレースホルダ、
      // rest 除外の destructuring など）を示す慣習として認める。
      // プリセット既定には `_` 除外がないため、このオプションのみ明示する。
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          args: "after-used",
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      // 複雑度・サイズ上限。core / gui と同値を vscode へ新規適用する。
      // コマンド登録・inline completion など分割を要する巨大関数は inline disable で理由を残す。
      complexity: ["error", { max: 36 }],
      "max-depth": ["error", { max: 6 }],
      "max-nested-callbacks": ["error", { max: 4 }],
      "max-params": ["error", { max: 8 }],
      "max-statements": ["error", { max: 108 }],
      "max-lines-per-function": ["error", { max: 500 }],
    },
  },
  {
    // 型情報を要しない JS 系ルールは TS / JS の両方へ適用するため、
    // files を絞らない独立ブロックに置く。
    rules: {
      // 文字列連結はテンプレートリテラルに統一し、補間箇所を読み取りやすくする。
      // 2027-01-01 実測は全11configで183件（ここでは11件）で、全件是正済み。
      "prefer-template": "error",
      // 同名のプロパティ代入・メソッド定義は短縮記法に統一する。
      // 2027-01-01 実測は全11configで138件（ここでは5件）で、全件是正済み。
      "object-shorthand": "error",
      // return する分岐の後の else は不要な入れ子になるため禁止する
      // （else if 連鎖は既定どおり許容する）。
      // 2027-01-01 実測は全11configで114件（ここでは13件）で、全件是正済み。
      "no-else-return": "error",
      // else の中の単独 if は else if に畳んで分岐の並びを平らにする。
      // 2027-01-01 実測は全11configで21件（ここでは2件）で、全件是正済み。
      "no-lonely-if": "error",
      // コールバックは this を束縛しないアロー関数に統一し、
      // this の指す先の読み違いを防ぐ。名前付き関数式はコンストラクタ
      // モックや再帰参照など意図がある形として許容する。
      // 2027-01-01 実測は全11configで13件（ここでは0件）で、全件是正済み。
      "prefer-arrow-callback": ["error", { allowNamedFunctions: true }],
      // 同名へのリネームは冗長なため禁止する。
      // 2027-01-01 実測は全11configで1件（ここでは0件）で、全件是正済み。
      "no-useless-rename": "error",
    },
  },
  {
    files: ["src/webviewProtocol.ts"],
    plugins: {
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      // `disposable` / `timeout` は cleanup クロージャから参照され、宣言後に代入する。
      // `const` へ直代入すると TDZ で参照できず、`let` が正しい。
      "prefer-const": "off",
    },
  },
  {
    files: [
      "src/**/*.test.ts",
      "src/**/*.test.tsx",
      "src/**/*.spec.ts",
      "src/**/*.spec.tsx",
      "src/**/*.vitest.ts",
    ],
    plugins: {
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      // テストは private メンバーへ括弧表記でアクセスする（TS の private 検査は括弧
      // アクセスを通し、dot 表記は通さない）。dot-notation の autofix はそれを dot
      // 表記へ変えて型エラーにする。
      "@typescript-eslint/dot-notation": "off",
      // テスト mock は任意の型でスタブを生成するため any が許容される（プロジェクト規約）。
      "@typescript-eslint/no-explicit-any": "off",
      // テストは vi.fn() などの mock メソッドを expect に渡して呼び出しを検証する。
      // この参照は this 束縛の実行時危険を伴わないため、unbound-method は off にする。
      "@typescript-eslint/unbound-method": "off",
      // テストは mock 結果や Map.get の返り値が非 null であることを前提にアサートする。
      // ガードで包むとアサートの意図が薄れ、失敗理由が分かりにくくなるため `!` を許容する
      // （no-explicit-any と同じ方針）。
      "@typescript-eslint/no-non-null-assertion": "off",
      // 複雑度・サイズ上限は本番コードの読みやすさの基準であり、テストへは適用しない。
      // テストは 1 つの describe / it に多数の検証をまとめる慣習で、関数が構造的に大きくなる
      // （2026-12-26 実測で `max-lines-per-function` 2 件、`max-nested-callbacks` 2 件がテスト由来）。
      "max-lines-per-function": "off",
      "max-nested-callbacks": "off",
      // テストのスタブ関数は mock 対象の interface 契約に合わせて async を付ける
      // （async を外すと mock の型契約が変わる）。読みやすさの基準には寄与しないため off。
      "@typescript-eslint/require-await": "off",
      // テストは mock / any 前提の書き方が中心のため、no-unsafe 系は off にする
      // （2027-01-02 実測でテスト由来304件）。strict-boolean-expressions と
      // no-unnecessary-condition はテストにも適用する。
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unsafe-return": "off",
    },
  },
  {
    // VSCode API 型・プロトコル層・デコレータ・dynamic native module など、any が型柔軟性のために必要。
    files: [
      "src/stubs/promiseUtils.ts",
      "src/webviewProtocol.ts",
      "src/activation/NextEditWindowManager.ts",
      "src/commands.ts",
      "src/autocomplete/lsp.ts",
      "src/debug/debug.ts",
      "src/util/getTheme.ts",
      "src/terminal/terminalEmulator.ts",
    ],
    plugins: {
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
  {
    // src/otherExtensions/git.d.ts は vendored な型定義のため対象外とする
    // （他configと同じく **/*.d.ts を除外する）。
    ignores: ["out/**/*", "scripts/**/*", "**/*.d.ts"],
  },
);
