import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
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
      // 移行前 (.eslintrc.json / .eslintrc.shared.json) と同等の厳格さを保つ。
      // eslint.configs.recommended / tseslint.configs.recommended は移行前には
      // 有効でなかったため、ここでも適用しない（厳格化はルール単位で行う）。
      // 単位厳格化の方針により、warn は error へ昇格済み（ADR 033: 警告0が合格）。
      "no-negated-condition": "error",
      "no-throw-literal": "error",
      "no-extra-boolean-cast": "error",
      "@typescript-eslint/naming-convention": "off",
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
      "@typescript-eslint/no-confusing-void-expression": "error",
      "@typescript-eslint/await-thenable": "error",
      "@typescript-eslint/no-base-to-string": "error",
      "@typescript-eslint/no-unsafe-enum-comparison": "error",
      "@typescript-eslint/no-redundant-type-constituents": "error",
      "@typescript-eslint/no-empty-function": "error",
      "@typescript-eslint/semi": "off",
      quotes: ["off", "double", {}],
      curly: "off",
      semi: "off",
      eqeqeq: "error",
      complexity: ["error", { max: 36 }],
      "max-lines-per-function": ["error", { max: 500 }],
      "max-statements": ["error", { max: 108 }],
      "max-depth": ["error", { max: 6 }],
      "max-nested-callbacks": ["error", { max: 4 }],
      "max-params": ["error", { max: 8 }],
    },
  },
  {
    files: [
      "**/*.test.ts",
      "**/*.test.tsx",
      "**/*.spec.ts",
      "**/*.spec.tsx",
      "**/*.vitest.ts",
    ],
    rules: {
      "max-lines-per-function": "off",
      // テストは private メンバーへ括弧表記でアクセスする（TS の private 検査は括弧アクセスを通し、
      // dot 表記は通さない）。dot-notation の autofix はそれを dot 表記へ変えて型エラーになる。
      "@typescript-eslint/dot-notation": "off",
    },
  },
  {
    files: ["protocol/**/*.ts"],
    plugins: {
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      // TypeScript は object literal の type 別名には暗黙の index signature を与えるが、
      // interface には与えない。`IMessenger` の `IProtocol` 制約はこの暗黙 index
      // signature に依存しているため、protocol 配下を interface へ変換すると型エラーになる。
      "@typescript-eslint/consistent-type-definitions": "off",
    },
  },
  {
    files: ["autocomplete/context/root-path-context/test/files/**/*.ts"],
    plugins: {
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      // 索引テスト用フィクスチャは未定義型 (Person / Address) を意図的に含み、
      // `@ts-nocheck` で型チェックしていない。未定義型は TS 上で error 型 (= any) とされ、
      // union の他の構成型を打ち消すため、no-redundant-type-constituents は
      // フィクスチャの意図と合わない。
      "@typescript-eslint/no-redundant-type-constituents": "off",
    },
  },
  {
    ignores: ["out", "dist", "vendor/**", "**/vendor/**", "**/*.d.ts"],
  },
);
