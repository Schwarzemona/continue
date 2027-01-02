import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

// core / gui / cli / vscode と同じ基準を packages にも段階的に適用する。
// recommended プリセットを基盤とし、型情報を使うルールはルール単位で明示する。
export default defineConfig(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.ts"],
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
      // 型情報を使う recommended-type-checked 群。
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/no-unnecessary-type-assertion": "error",
      // 非 null アサーション (`!`) は null 可能性を型へ反映させない手動断言のため禁止する。
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/prefer-optional-chain": "error",
      "@typescript-eslint/prefer-nullish-coalescing": [
        "error",
        {
          // falsy と nullish が異なるプリミティブや、意図を判別できない混在論理式・
          // 三項は対象外とし、object/array の nullish フォールバックだけを指摘する。
          ignorePrimitives: {
            bigint: true,
            boolean: true,
            number: true,
            string: true,
          },
          ignoreMixedLogicalExpressions: true,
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
      // テンプレートリテラルの暗黙文字列化で "[object Object]" 等を混ぜない。
      // 文字列化の表現が定まる型だけを許容する。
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
      "@typescript-eslint/no-array-delete": "error",
      "@typescript-eslint/no-duplicate-type-constituents": "error",
      "@typescript-eslint/no-implied-eval": "error",
      "@typescript-eslint/only-throw-error": "error",
      "@typescript-eslint/prefer-promise-reject-errors": "error",
      "@typescript-eslint/restrict-plus-operands": "error",
      // async なのに await を含まない関数を指摘する。型契約を保つ場合は
      // async を外して戻り値を Promise.resolve() で包む。
      "@typescript-eslint/require-await": "error",

      // 型情報で「不要」と判定できる式・引数・比較を残さない。
      "@typescript-eslint/no-unnecessary-boolean-literal-compare": "error",
      "@typescript-eslint/no-unnecessary-template-expression": "error",
      "@typescript-eslint/no-unnecessary-type-arguments": "error",
      "@typescript-eslint/no-useless-default-assignment": "error",
      "@typescript-eslint/prefer-find": "error",
      "@typescript-eslint/prefer-string-starts-ends-with": "error",

      // union 型の switch でケース漏れを指摘する。新しいメンバーが増えたときに
      // default へ黙って落ちるのではなく、処理するかどうかを明示させる。
      // 2027-01-01 実測は全11configで41件（ここでは0件）で、全件是正済み。
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      // `import { type X }` だけの import は実行時に副作用 import として残る。
      // 型だけなら `import type` と書いて実行時依存がないことを明示する。
      // 2027-01-01 実測は全11configで18件（ここでは0件）で、全件是正済み。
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
      // 2027-01-01 実測は全11configで187件（ここでは1件）で、全件是正済み。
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
      // 2027-01-01 実測は全11configで335件（ここでは4件）で、全件是正済み。
      "@typescript-eslint/consistent-type-imports": "error",
      // 配列型はコードベースの多数派である `T[]` 形式に統一する
      // （`Array<T>` は86箇所、`T[]` は約3000箇所。複合型でも `T[]` が多数派のため
      // array-simple ではなく array を選ぶ）。
      // 2027-01-01 実測は全11configで50件（ここでは1件）で、全件是正済み。
      "@typescript-eslint/array-type": ["error", { default: "array" }],
      // インデックス型はコードベースの多数派である `Record<K, V>` 形式に統一する
      // （Record は388箇所、index signature は73箇所）。
      // 2027-01-01 実測は全11configで48件（ここでは2件）で、全件是正済み。
      "@typescript-eslint/consistent-indexed-object-style": ["error", "record"],
      // ジェネリック型引数はコンストラクタ側ではなく変数側の型注釈に置く。
      // 2027-01-01 実測は全11configで5件（ここでは1件）で、全件是正済み。
      "@typescript-eslint/consistent-generic-constructors": "error",
      // 型だけの再 export は `export type` と明示する。
      // 2027-01-01 実測は全11configで3件（ここでは0件）で、全件是正済み。
      "@typescript-eslint/consistent-type-exports": "error",

      // any 経由の代入・メンバーアクセス・呼び出し・引数・戻り値は、型検査を
      // 素通りして実行時エラーになるため禁止する。外部境界では unknown で
      // 受けて型ガードで検証する。テストは mock 前提のため下の上書きで off。
      // 2027-01-02 実測は packages 7config の本番で48件（ここでは11件）で、全件是正済み。
      "@typescript-eslint/no-unsafe-assignment": "error",
      "@typescript-eslint/no-unsafe-member-access": "error",
      "@typescript-eslint/no-unsafe-call": "error",
      "@typescript-eslint/no-unsafe-argument": "error",
      "@typescript-eslint/no-unsafe-return": "error",
      // 条件式は boolean だけを許し、文字列の空・数値の 0・nullish の
      // 取り違えを明示させる（オプションは既定のまま全て厳格）。
      // 2027-01-02 実測は packages 7config で162件（ここでは34件）で、全件是正済み。
      "@typescript-eslint/strict-boolean-expressions": "error",
      // 型の上で到達不能な条件・optional chain は、型と実装のどちらかが
      // ずれている兆候のため残さない。外部入力の防御として必要な箇所は
      // 型を unknown 化して検証するか、理由付きで個別に許容する。
      // 2027-01-02 実測は packages 7config で60件（ここでは1件）で、全件是正済み。
      "@typescript-eslint/no-unnecessary-condition": "error",

      // 未使用の変数・引数・catch 引数を検出する。`_` 接頭辞は意図的な未使用として認める。
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          args: "after-used",
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],

      // 複雑度・サイズ上限（core と同じ閾値）。
      complexity: ["error", { max: 36 }],
      "max-depth": ["error", { max: 6 }],
      "max-nested-callbacks": ["error", { max: 4 }],
      "max-params": ["error", { max: 8 }],
      "max-statements": ["error", { max: 108 }],
      "max-lines-per-function": ["error", { max: 500 }],

      // 整形は Prettier の責務。
      "@typescript-eslint/semi": "off",
      quotes: ["off", "double", {}],
      curly: "off",
      semi: "off",
    },
  },
  {
    // 型情報を要しない JS 系ルールは TS / JS の両方へ適用するため、
    // files を絞らない独立ブロックに置く。
    rules: {
      // 文字列連結はテンプレートリテラルに統一し、補間箇所を読み取りやすくする。
      // 2027-01-01 実測は全11configで183件（ここでは1件）で、全件是正済み。
      "prefer-template": "error",
      // 同名のプロパティ代入・メソッド定義は短縮記法に統一する。
      // 2027-01-01 実測は全11configで138件（ここでは2件）で、全件是正済み。
      "object-shorthand": "error",
      // return する分岐の後の else は不要な入れ子になるため禁止する
      // （else if 連鎖は既定どおり許容する）。
      // 2027-01-01 実測は全11configで114件（ここでは4件）で、全件是正済み。
      "no-else-return": "error",
      // else の中の単独 if は else if に畳んで分岐の並びを平らにする。
      // 2027-01-01 実測は全11configで21件（ここでは0件）で、全件是正済み。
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
    files: [
      "**/*.test.ts",
      "**/*.test.tsx",
      "**/*.test.skip.ts",
      "**/*.spec.ts",
      "**/*.spec.tsx",
      "**/*.vitest.ts",
      "**/test/**",
      "**/__tests__/**",
      "**/*TestHarness*",
    ],
    rules: {
      // テストは private メンバーへ括弧表記でアクセスするため dot-notation と衝突する。
      "@typescript-eslint/dot-notation": "off",
      // テスト mock は任意の型でスタブを生成するため any を許容する（プロジェクト規約）。
      "@typescript-eslint/no-explicit-any": "off",
      // テストのアサーション連鎖は void を返すため衝突する。
      "@typescript-eslint/no-confusing-void-expression": "off",
      // テストは mock メソッドを expect に渡して検証するため this 束縛の危険がない。
      "@typescript-eslint/unbound-method": "off",
      // テストは非 null 前提のアサートを許容する。
      "@typescript-eslint/no-non-null-assertion": "off",
      // 複雑度・サイズ上限は本番コードの基準であり、テストへは適用しない。
      "max-lines-per-function": "off",
      "max-nested-callbacks": "off",
      // テストのスタブは mock 対象の型契約に合わせて async を付ける。
      "@typescript-eslint/require-await": "off",

      // テストは mock や any 前提の書き方が多いため、any 経由の操作は許容する
      // （strict-boolean-expressions と no-unnecessary-condition はテストも適用）。
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unsafe-return": "off",
    },
  },
  {
    ignores: [
      "dist",
      "node_modules",
      "**/*.d.ts",
      // node-fetch 3.3.2 のパッチ版 vendored コード。手書きのテスト
      // (node-fetch-patch.test.js) は対象に残し、本体だけ除外する。
      "src/node-fetch-patch.js",
    ],
  },
);
