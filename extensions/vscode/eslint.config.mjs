import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

// `files` を src 配下の .ts に絞っている理由: 対象をリポジトリ全体に広げると
// 型解決がヒープ不足で異常終了するため（2026-12-17 実測: `eslint .` は exit 134、
// `eslint src` は exit 0）。`npm run lint` は `eslint src` を実行する。
export default defineConfig(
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
      // 移行前 (.eslintrc.json) と同等の厳格さを保つ。recommended 群は移行前には
      // 有効でなかったため適用しない（厳格化はルール単位で行う）。
      // 単位厳格化の方針により、warn は error へ昇格済み（ADR 033: 警告0が合格）。
      "no-extra-boolean-cast": "error",

      "@typescript-eslint/no-duplicate-type-constituents": "error",
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unnecessary-type-assertion": "error",
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/prefer-optional-chain": "error",
      "@typescript-eslint/no-inferrable-types": "error",
      "@typescript-eslint/dot-notation": "error",
      "@typescript-eslint/consistent-type-definitions": "error",
      "@typescript-eslint/consistent-generic-constructors": "error",
      "@typescript-eslint/no-meaningless-void-operator": "error",
      "@typescript-eslint/prefer-reduce-type-parameter": "error",
      "no-var": "error",
      "prefer-const": "error",
      "@typescript-eslint/prefer-includes": "error",
      "@typescript-eslint/return-await": "error",
      "no-case-declarations": "error",
      "no-empty": "error",
      "require-yield": "error",
      "no-useless-catch": "error",
      "no-useless-concat": "error",
      "no-ex-assign": "error",
      "@typescript-eslint/no-for-in-array": "error",
      "no-useless-escape": "error",
      // 外側のスコープの変数名を再宣言（shadow）することを検出する。
      // `@typescript-eslint/no-shadow` は非推奨（deprecated）で、ESLint 本体の
      // `no-shadow` が interface / type parameter など TS 構文も検出できるため、
      // base 側を有効化する（実測で base 17 件 = extension 17 件、検出差なし）。
      "no-shadow": "error",
      "@typescript-eslint/no-confusing-void-expression": "error",
      "@typescript-eslint/prefer-function-type": "error",
      "@typescript-eslint/await-thenable": "error",
      "@typescript-eslint/no-base-to-string": "error",
      "@typescript-eslint/no-unsafe-enum-comparison": "error",
      "@typescript-eslint/no-redundant-type-constituents": "error",
      "@typescript-eslint/no-empty-function": "error",
      "@typescript-eslint/no-explicit-any": "error",
      // @ts-ignore / @ts-nocheck を禁止し、@ts-expect-error には理由コメントを必須とする
      // （allowWithDescription: true）。理由のない @ts-expect-error も違反として検出する。
      "@typescript-eslint/ban-ts-comment": [
        "error",
        {
          "ts-expect-error": "allow-with-description",
          minimumDescriptionLength: 3,
        },
      ],
      // 未使用の変数・引数・catch 引数・型パラメータを検出する。
      // `_` 接頭辞は「意図的な未使用」（VS Code API 契約で必要なプレースホルダ、
      // rest 除外の destructuring など）を示す慣習として認める。
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          args: "after-used",
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      // メソッドを this から切り離して参照するケースを検出する。
      // 本番コードでは arrow 関数や `.bind()` で this を明示的に束縛する。
      "@typescript-eslint/unbound-method": "error",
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
    ignores: ["out/**/*", "scripts/**/*"],
  },
);
