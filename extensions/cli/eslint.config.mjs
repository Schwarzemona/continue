import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  // recommended プリセットを基盤とする。深刻度はプリセット既定に従い、warn は warn のまま
  // 尊重する（core / gui / vscode と同じ方針）。
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{js,cjs,mjs,jsx,ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: {
        ...globals.node,
      },
    },
  },
  {
    files: ["src/**/*.ts", "src/**/*.tsx", "vitest.setup.ts"],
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
      // 反映させない。recommended プリセットは本ルールを有効化しないため明示する。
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
      // フィールド参照で文字列化する。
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
      // async なのに await を含まない関数を指摘する。ルールの suggestion は `async`
      // 除去と同時に戻り値注釈を `Promise<T>` から `T` へ書き換えるため、async 除去は
      // 戻り値契約を保つ定型で是正する。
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
      // 2027-01-01 実測は全11configで41件（ここでは5件）で、全件是正済み。
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      // `import { type X }` だけの import は実行時に副作用 import として残る。
      // 型だけなら `import type` と書いて実行時依存がないことを明示する。
      // 2027-01-01 実測は全11configで18件（ここでは9件）で、全件是正済み。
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
      // 2027-01-01 実測は全11configで187件（ここでは19件）で、全件是正済み。
      "@typescript-eslint/prefer-readonly": "error",
      // 外側スコープの変数を同名で覆う宣言は、どちらを指すか読み手が
      // 追いにくく、取り違えの温床になるため禁止する。
      // 2027-01-01 実測は全11configで50件（ここでは46件）で、全件是正済み。
      "@typescript-eslint/no-shadow": "error",
      // `String.match` は global フラグで戻り値の形が変わる。
      // キャプチャ取得は `RegExp.exec` に統一して意図を明示する。
      // 2027-01-01 実測は全11configで45件（ここでは9件）で、全件是正済み。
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
      // 2027-01-01 実測は全11configで335件（ここでは225件）で、全件是正済み。
      "@typescript-eslint/consistent-type-imports": "error",
      // 配列型はコードベースの多数派である `T[]` 形式に統一する
      // （`Array<T>` は86箇所、`T[]` は約3000箇所。複合型でも `T[]` が多数派のため
      // array-simple ではなく array を選ぶ）。
      // 2027-01-01 実測は全11configで50件（ここでは18件）で、全件是正済み。
      "@typescript-eslint/array-type": ["error", { default: "array" }],
      // インデックス型はコードベースの多数派である `Record<K, V>` 形式に統一する
      // （Record は388箇所、index signature は73箇所）。
      // 2027-01-01 実測は全11configで48件（ここでは1件）で、全件是正済み。
      "@typescript-eslint/consistent-indexed-object-style": ["error", "record"],
      // ジェネリック型引数はコンストラクタ側ではなく変数側の型注釈に置く。
      // 2027-01-01 実測は全11configで5件（ここでは4件）で、全件是正済み。
      "@typescript-eslint/consistent-generic-constructors": "error",
      // 型だけの再 export は `export type` と明示する。
      // 2027-01-01 実測は全11configで3件（ここでは0件）で、全件是正済み。
      "@typescript-eslint/consistent-type-exports": "error",

      // 条件式は boolean だけを受け付ける。文字列の空判定や数値の 0 判定を
      // truthiness に任せると、空文字・0・NaN・nullish の区別が読み手に
      // 伝わらず、型が嘘をついている箇所も隠れる。既定（全て厳格）のまま
      // 明示書き換えで是正した。
      // 2027-01-02 実測はここで688件（本番595件 / テスト93件）で、全件是正済み。
      "@typescript-eslint/strict-boolean-expressions": "error",
      // 型の上で到達不能な条件は、意図した防御なのか型の嘘なのかを
      // 判別できない。外部入力の防御は unknown 化＋検証や型の付け直しで
      // 保持し、型が保証するものだけを除去した。
      // 2027-01-02 実測はここで194件（本番144件 / テスト50件）で、全件是正済み。
      "@typescript-eslint/no-unnecessary-condition": "error",
      // any 値の代入・メンバーアクセス・呼び出し・引数・return は、型検査を
      // 素通りして実行時エラーの温床になる。any の発生源は型付け・unknown 化＋
      // 型ガードで潰し、境界でのみ理由コメント付きで型付け直す。
      // 2027-01-02 実測はここで本番741件（assignment 262 / member-access 347 /
      // call 42 / argument 60 / return 30）で、全件是正済み。
      // テストはモック前提のため下のテストブロックで off にする。
      "@typescript-eslint/no-unsafe-assignment": "error",
      "@typescript-eslint/no-unsafe-member-access": "error",
      "@typescript-eslint/no-unsafe-call": "error",
      "@typescript-eslint/no-unsafe-argument": "error",
      "@typescript-eslint/no-unsafe-return": "error",

      // 未使用の変数・引数・catch 引数・型パラメータを検出する。
      // `_` 接頭辞は「意図的な未使用」を示す慣習として認める。
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          args: "after-used",
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],

      // 複雑度・サイズ上限は core / gui / vscode と同じ値を使う。
      complexity: ["error", { max: 36 }],
      "max-depth": ["error", { max: 6 }],
      "max-nested-callbacks": ["error", { max: 4 }],
      "max-params": ["error", { max: 8 }],
      "max-statements": ["error", { max: 108 }],
      "max-lines-per-function": ["error", { max: 500 }],

      // CLI は stdin/stdout/stderr が本体であり、console は正規の出力手段。
      "no-console": "off",

      // 未使用検査は型情報を使う @typescript-eslint/no-unused-vars に一本化する。
      "no-unused-vars": "off",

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
      // 2027-01-01 実測は全11configで183件（ここでは49件）で、全件是正済み。
      "prefer-template": "error",
      // 同名のプロパティ代入・メソッド定義は短縮記法に統一する。
      // 2027-01-01 実測は全11configで138件（ここでは30件）で、全件是正済み。
      "object-shorthand": "error",
      // return する分岐の後の else は不要な入れ子になるため禁止する
      // （else if 連鎖は既定どおり許容する）。
      // 2027-01-01 実測は全11configで114件（ここでは23件）で、全件是正済み。
      "no-else-return": "error",
      // else の中の単独 if は else if に畳んで分岐の並びを平らにする。
      // 2027-01-01 実測は全11configで21件（ここでは3件）で、全件是正済み。
      "no-lonely-if": "error",
      // コールバックは this を束縛しないアロー関数に統一し、
      // this の指す先の読み違いを防ぐ。名前付き関数式はコンストラクタ
      // モックや再帰参照など意図がある形として許容する。
      // 2027-01-01 実測は全11configで13件（ここでは3件）で、全件是正済み。
      "prefer-arrow-callback": ["error", { allowNamedFunctions: true }],
      // 同名へのリネームは冗長なため禁止する。
      // 2027-01-01 実測は全11configで1件（ここでは1件）で、全件是正済み。
      "no-useless-rename": "error",
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: {
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      // CLI は OpenAI / MCP / config-yaml / ink の動的 JSON と境界を扱う。core でも
      // 同じ境界ファイルは any を許容しているが、CLI は復元直後であり境界を段階的に
      // unknown へ寄せるため、src 全体を一時的に許容する。
      "@typescript-eslint/no-explicit-any": "off",
      // tool/service/UI hook は interface 契約が Promise を要求するため、await を含まない
      // async 実装を許容する。async を除去すると戻り値契約が壊れる。
      "@typescript-eslint/require-await": "off",
    },
  },
  {
    files: [
      "src/commands/serve.ts",
      "src/ui/UserInput.tsx",
      "src/ui/hooks/useChat.ts",
    ],
    rules: {
      // フォークで復元した CLI の既存サーバー / TUI は単一 lifecycle 関数が大きい。
      // 分割は Ctrl+C / Ink lifecycle の挙動変更リスクが高いため、段階的 refactor まで
      // これらの既存ファイルだけ関数行数を例外化する。
      "max-lines-per-function": "off",
    },
  },
  {
    files: [
      "src/**/*.test.ts",
      "src/**/*.test.tsx",
      "src/**/*.spec.ts",
      "src/**/*.spec.tsx",
      "src/**/*.vitest.ts",
      "src/**/*.vitest.tsx",
      "src/**/__tests__/**",
      "src/**/__mocks__/**",
      "src/e2e/**",
      "src/test-helpers/**",
      "vitest.setup.ts",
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
      // テストはモックや any 前提の書き方が多いため、no-unsafe 系は off にする
      // （strict-boolean-expressions / no-unnecessary-condition はテストでも on）。
      // 2027-01-02 実測はテストで1,696件。
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      // テストは vi.fn() などの mock メソッドを expect に渡して呼び出しを検証する。
      // この参照は this 束縛の実行時危険を伴わないため、unbound-method は off にする。
      "@typescript-eslint/unbound-method": "off",
      // テストは mock 結果や Map.get の返り値が非 null であることを前提にアサートする。
      // ガードで包むとアサートの意図が薄れ、失敗理由が分かりにくくなるため `!` を許容する。
      "@typescript-eslint/no-non-null-assertion": "off",
      // 複雑度・サイズ上限は本番コードの読みやすさの基準であり、テストへは適用しない。
      "max-lines-per-function": "off",
      "max-nested-callbacks": "off",
      // テストのスタブ関数は mock 対象の interface 契約に合わせて async を付ける。
      // async を外すと mock の型契約が変わるため off。
      "@typescript-eslint/require-await": "off",
      // Vitest の beforeEach / afterEach などは async コールバックを公式に受け付ける。
      // 同期戻り値を期待する callback 型として解釈されるため、誤検知を避ける。
      "@typescript-eslint/no-misused-promises": "off",
      // テストのスタブ generator は mock の戻り値契約として async iterator を返すため、
      // 自身に yield を含まない。
      "require-yield": "off",
    },
  },
  {
    ignores: [
      "dist/**/*",
      "node_modules/**/*",
      "stubs/**/*",
      "test-fixtures/**/*",
      "*.config.js",
      "*.config.mjs",
    ],
  },
);
