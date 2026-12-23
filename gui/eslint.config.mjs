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
      // 外側のスコープの変数名を再宣言（shadow）することを検出する。
      // `@typescript-eslint/no-shadow` は非推奨（deprecated）で、ESLint 本体の
      // `no-shadow` が interface / type parameter など TS 構文も検出できるため、
      // base 側を有効化する（実測で base 17 件 = extension 17 件、検出差なし）。
      "no-shadow": "error",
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
      // 未使用の変数・引数・catch 引数・型パラメータを検出する。
      // `_` 接頭辞は「意図的な未使用」（rest 除外の destructuring など）を示す
      // 慣習として認める。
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
      "no-barrel-files/no-barrel-files": "error",
      // React の実バグ・セキュリティ群（ステージ 1-22）。
      // Hook の呼び出し規約、リストの key 漏れ、イベントリスナーのリーク、
      // innerHTML 注入を検出する。
      "react/rules-of-hooks": "error",
      "react/no-missing-key": "error",
      "react/web-api-no-leaked-event-listener": "error",
      "react/dom-no-dangerously-set-innerhtml": "error",
      // Hook の依存配列の整合性を検証する。stale closure を検出するため、
      // 参照安定な dispatch / ideMessenger / ref の deps 追加を基本に、
      // deps を引数で受けるフック API などは理由付き inline disable で扱う。
      "react/exhaustive-deps": "error",
      // React 19 では useContext より use の方が柔軟（条件文・ループ内で呼べる）ため
      // useContext の直接使用を検出する。gui は React 19 + SPA（Server Components なし）
      // で全 use がトップレベル呼び出しのため use へ置換済み。
      // 注意: このルールは --fix 対象外（suggestion のみ）で、suggestion は import 文を
      // 更新しないため、新規違反が出た場合は import の `useContext` → `use` も手で直す。
      "react/no-use-context": "error",
      // 意味を持たない式文（`foo();` 以外の単独参照や `a && b()` の短絡など）を検出する。
      "no-unused-expressions": [
        "error",
        {
          // 意図的な短絡評価（optional chaining 呼び出しなど）は許可しない方針で、
          // allowShortCircuit / allowTernary は指定しない。
          allowTaggedTemplates: false,
        },
      ],
      // switch の case 落ち（fallthrough）を検出する。
      "no-fallthrough": "error",
      // JSX で描画されるたびに新しいコンポーネントインスタンスが作られる
      // 「静的でないコンポーネント定義（render 中に定義されたコンポーネント）」を検出する。
      "react/static-components": "error",
      // コンポーネントの入れ子定義（他コンポーネントの内部でコンポーネントを定義する）を検出する。
      // 入れ子定義は再レンダリングごとに unmount / remount を起こし、state 喪失・性能劣化の原因となる。
      "react/no-nested-component-definitions": "error",
      // 配列の index を JSX の key に使うことを検出する。キーはデータ由来の一意 id
      // （profile.id・option.title・ContextItemId など）を選ぶ。一意 id がなくリストが
      // 静的または追記専用の箇所は、index キーが安全である理由を添えて inline disable する。
      "react/no-array-index-key": "error",
      // effect 内の setState を検出する（render 中の状態更新・不要な再レンダリング防止）。
      "react/set-state-in-effect": "error",
      // useRef で返される変数名は `xxxRef` サフィックスを必須とする。
      "react/naming-convention-ref-name": "error",
      // <Context.Provider> の JSX より <Context> 直接描画（React 19）を推奨する。
      "react/no-context-provider": "error",
      // React 19 では forwardRef 不要（ref を props で受け取る）ため検出する。
      "react/no-forward-ref": "error",
      // 後始末されない setTimeout/setInterval によるリークを検出する。
      "react/web-api-no-leaked-timeout": "error",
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
      // テストは vi.fn() などの mock メソッドを expect に渡して呼び出しを検証する。
      // この参照は this 束縛の実行時危険を伴わないため、unbound-method は off にする。
      "@typescript-eslint/unbound-method": "off",
    },
  },
  {
    // 第三パーティ製 API の型が緩く、any が型柔軟性のために必要（lint で検証済み）。
    // 個別に型付け可能なファイルは除外から外し、実型へ置換済み。
    files: [
      // react-markdown の pre オーバーライド: hast の data-* と子要素 props を読む
      "src/components/StyledMarkdownPreview/index.tsx",
      // mdast visitor: 位置ノードや data-* が mdast 型では表現しきれない
      "src/components/StyledMarkdownPreview/utils/remarkTables.tsx",
      // TipTap 内部 API: Extension.options / ReactRenderer.ref が未型付け
      "src/components/mainInput/TipTapEditor/TipTapEditor.tsx",
      "src/components/mainInput/TipTapEditor/utils/getSuggestion.ts",
      // MCP bridge SDK の onmessage / oncalltool ペイロード
      "src/pages/gui/ToolCallDiv/MCPAppRenderer.tsx",
      // AsyncThunk<any, any, any> の汎用 passthrough ヘルパ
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
