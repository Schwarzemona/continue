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
      // 外側のスコープの変数名を再宣言（shadow）することを検出する。
      // `@typescript-eslint/no-shadow` は非推奨（deprecated）で、ESLint 本体の
      // `no-shadow` が interface / type parameter など TS 構文も検出できるため、
      // base 側を有効化する（実測で base 54 件 = extension 54 件、検出差なし）。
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
      // `_` 接頭辞は「意図的な未使用」（デバッグ計測、interface 契約のプレースホルダ、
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
      "**/*.test.skip.ts",
      "**/*.spec.ts",
      "**/*.spec.tsx",
      "**/*.vitest.ts",
      "**/test/**",
      "**/*TestHarness*",
    ],
    rules: {
      "max-lines-per-function": "off",
      // テストは private メンバーへ括弧表記でアクセスする（TS の private 検査は括弧アクセスを通し、
      // dot 表記は通さない）。dot-notation の autofix はそれを dot 表記へ変えて型エラーになる。
      "@typescript-eslint/dot-notation": "off",
      // テスト mock は任意の型でスタブを生成するため any が許容される（プロジェクト規約）。
      "@typescript-eslint/no-explicit-any": "off",
      // テストのアサーション链（expect(...).toBe...()）は void を返すため、
      // no-confusing-void-expression と衝突する。
      "@typescript-eslint/no-confusing-void-expression": "off",
      // テストは vi.fn() などの mock メソッドを expect に渡して呼び出しを検証する。
      // この参照は this 束縛の実行時危険を伴わないため、unbound-method は off にする。
      "@typescript-eslint/unbound-method": "off",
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
      // IProtocol = Record<string, [any, any]> は messenger の双方向型柔軟性の根幹。
      // unknown にすると全 handler が narrowing を要求され破綻する。
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
  {
    // SDK 型・動的プロパティアクセス・デコレータなど、any が型柔軟性のために
    // 必要なファイル。unknown への完全変換は下流の呼び出し側を破綻させる。
    files: [
      "llm/openaiTypeConverters.ts",
      "llm/index.ts",
      "llm/llms/OpenAI.ts",
      "llm/llms/Anthropic.ts",
      "llm/llms/Gemini.ts",
      "llm/llms/gemini-types.ts",
      "llm/llms/TransformersJsEmbeddingsProvider.ts",
      "util/messageConversion.ts",
      "util/url.ts",
      "context/providers/**/*.ts",
      "context/index.ts",
      "context/retrieval/pipelines/**/*.ts",
      "tools/**/*.ts",
      "nextEdit/**/*.ts",
      "indexing/LanceDbIndex.ts",
      "indexing/refreshIndex.ts",
      "indexing/docs/crawlers/**/*.ts",
      "config/load.ts",
      "config/loadContextProviders.ts",
      "config/yaml/models.ts",
      "autocomplete/context/ContextRetrievalService.ts",
      "indexing/CodeSnippetsIndex.ts",
      "indexing/CodebaseIndexer.ts",
      "indexing/FullTextSearchCodebaseIndex.ts",
      "indexing/TestCodebaseIndex.ts",
      "indexing/chunk/ChunkCodebaseIndex.ts",
      "util/paths.ts",
      "config/ConfigHandler.ts",
      "core.ts",
    ],
    plugins: {
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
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
      // 索引テスト用フィクスチャはファイル先頭の @ts-nocheck で意図的に型チェックを
      // 抑制している。ban-ts-comment はこの @ts-nocheck を禁止するため off。
      "@typescript-eslint/ban-ts-comment": "off",
      // 索引テスト用フィクスチャは未使用の宣言（関数・クラス）を解析対象として
      // 意図的に含む。索引の参照解決テストはこれらの宣言名を検索するため、
      // 削除や _ 接頭辞のリネームはテストの意図と合わない。
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  {
    files: ["llm/countTokens.vitest.ts"],
    plugins: {
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      // 自動生成テスト。compileChatMessages の API 乖離（引数・戻り値型）と
      // extractToolSequence 戻り値の ChatMessage union（toolCallId 非共有）により、
      // ファイル先頭の @ts-nocheck で意図的に型チェックを抑制する。
      "@typescript-eslint/ban-ts-comment": "off",
    },
  },
  {
    files: ["llm/llms/TransformersJsEmbeddingsProvider.ts"],
    plugins: {
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      // vendored transformers.js の import は core の tsconfig (allowJs: true) では
      // any として解決されるが、gui の tsconfig (allowJs: false) では TS7016 になる。
      // @ts-expect-error は core で Unused・gui で必須となり tsconfig 差異で両立できないため、
      // @ts-ignore を残して off する。
      "@typescript-eslint/ban-ts-comment": "off",
    },
  },
  {
    ignores: ["out", "dist", "vendor/**", "**/vendor/**", "**/*.d.ts"],
  },
);
