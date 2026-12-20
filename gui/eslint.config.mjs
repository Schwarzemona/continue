import reactPlugin from "@eslint-react/eslint-plugin";
import noBarrelFiles from "eslint-plugin-no-barrel-files";
import { defineConfig } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

/**
 * ESLint flat config for `gui`.
 *
 * flat config 移行前（`.eslintrc.json`）では `eslint:recommended` /
 * `plugin:@typescript-eslint/recommended` 群はすべてコメントアウトされており、
 * 実効的なルールは `no-barrel-files` と `no-floating-promises` のみだった。
 * 移行時に recommended 群が有効化されて大量の既存違反が露出したため、
 * 厳格さは移行前と同じ水準に戻している。厳格化はルール単位で行うこと。
 */
export default defineConfig(
  {
    files: ["**/*.{js,cjs,mjs,jsx}"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parser: tseslint.parser,
      globals: {
        ...globals.browser,
        ...globals.node,
      },
      parserOptions: {
        project: ["./tsconfig.json", "./tsconfig.node.json"],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      react: reactPlugin,
      "no-barrel-files": noBarrelFiles,
      "@typescript-eslint": tseslint.plugin,
    },
    settings: {
      react: {
        version: "detect",
      },
    },
    rules: {
      "no-extra-boolean-cast": "error",
      "@typescript-eslint/naming-convention": "off",
      "@typescript-eslint/no-duplicate-type-constituents": "error",
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unnecessary-type-assertion": "error",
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
      "no-barrel-files/no-barrel-files": "error",
    },
  },
  {
    files: [
      "**/*.test.ts",
      "**/*.test.tsx",
      "**/*.spec.ts",
      "**/*.spec.tsx",
      "**/*.vitest.ts",
      // テスト用の mock ストア・フィクスチャも any を許容する。
      "src/util/test/**",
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
    },
  },
  {
    // SDK 型・mdast  visitor・TipTap 内部 API など、any が型柔軟性のために必要。
    files: [
      "src/components/StyledMarkdownPreview/**/*",
      "src/components/mainInput/TipTapEditor/**/*",
      "src/components/mainInput/Lump/**/*",
      "src/components/mainInput/InputToolbar.tsx",
      "src/components/console/Details.tsx",
      "src/components/Layout.tsx",
      "src/pages/gui/ToolCallDiv/**/*",
      "src/redux/slices/sessionSlice.ts",
    ],
    plugins: {
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
  {
    ignores: ["dist/**/*"],
  },
);
