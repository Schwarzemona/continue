#!/usr/bin/env node
// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md

import * as esbuild from "esbuild";
import { chmodSync, copyFileSync, writeFileSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";

// Parse command line arguments
const args = process.argv.slice(2);
const noMinify = args.includes("--no-minify");

const __dirname = dirname(fileURLToPath(import.meta.url));

// List of packages to mark as external (ONLY native modules that cannot be bundled)
// Note: Everything else will be bundled to create a self-contained CLI
// Users should not need to install any additional dependencies
const external = [
  "fsevents", // macOS native file watcher (optional dependency)
  "./xhr-sync-worker.js", // JSDOM worker file that needs to be copied separately
  // Codebase 検索の索引（LanceDB + sqlite）が使うネイティブ依存
  // （sqlite3 / sqlite / vectordb）は external にしない。external の静的
  // import は単一ファイルバンドルの先頭へ巻き上げられ、依存が無い環境で
  // CLI 自体が起動しなくなるため。下の lazyNativeDepsPlugin で、実際に
  // 使われる時点まで読み込みを遅らせるスタブへ差し替える。
];

// core/llm は CommonJS 前提で __dirname を使う（asyncEncoder.ts の workerCodeFilePath）。
// ESM 出力では __dirname/__filename が存在しないため、バンドル先基準の shim を inject する。
// require も既存 banner で注入済みなので、esbuild の shims オプションは使わない。
const cjsGlobalsBanner = `
import { createRequire as __continueCreateRequire } from "module";
import { fileURLToPath as __continueFileURLToPath } from "url";
import { dirname as __continueDirname } from "path";
const require = __continueCreateRequire(import.meta.url);
const __filename = __continueFileURLToPath(import.meta.url);
const __dirname = __continueDirname(__filename);
`;

console.log("Building CLI with esbuild...");

// Plugin to handle optional react-devtools-core
const optionalDevtoolsPlugin = {
  name: "optional-devtools",
  setup(build) {
    build.onResolve({ filter: /^react-devtools-core$/ }, () => {
      // Return path to our stub instead of marking as external
      return { path: resolve(__dirname, "stubs/react-devtools-core.js") };
    });
  },
};

// core の TransformersJsEmbeddingsProvider は vendored transformers.js を
// 動的 import し、onnxruntime-node / sharp 等のネイティブ依存を引くため
// バンドルできない。CLI では transformers.js 埋め込み未対応（Codebase
// ツールが明示エラーを返す）なので、明示エラーだけを出すスタブへ差し替える。
// Codebase 索引・embed モデル実体化の経路がこの provider を引くようになった
// ため必要になった。
const transformersJsStubPlugin = {
  name: "transformers-js-stub",
  setup(build) {
    build.onResolve({ filter: /TransformersJsEmbeddingsProvider/ }, () => {
      return {
        path: resolve(__dirname, "stubs/transformersJsEmbeddingsProvider.js"),
      };
    });
  },
};

// Codebase 索引（LanceDB + sqlite）のネイティブ依存を遅延読み込みにする。
// core 側は sqlite / sqlite3 を静的 import するため、そのまま external に
// するとバンドル先頭の静的 import になり、依存が無い環境で CLI が起動
// しない。実際に索引へ触る時点（Codebase ツール実行時）まで require を
// 遅らせ、無い場合はその場で理由付きエラーを投げる。Codebase ツール側が
// それを「検索は実行されていません」という明示エラーへ変換する。
const lazyNativeDepsPlugin = {
  name: "lazy-native-deps",
  setup(build) {
    build.onResolve({ filter: /^(sqlite|sqlite3|vectordb)$/ }, (args) => {
      return { path: args.path, namespace: "lazy-native" };
    });
    build.onLoad({ filter: /.*/, namespace: "lazy-native" }, (args) => {
      const pkg = args.path;
      const header = `
import { createRequire } from "module";
const __req = createRequire(import.meta.url);
let __cached;
function __load() {
  if (!__cached) {
    try {
      __cached = __req(${JSON.stringify(pkg)});
    } catch (error) {
      throw new Error(
        "ネイティブ依存 ${pkg} を読み込めません。CLI の依存関係をインストールしてください（extensions/cli で npm install）。元のエラー: " +
          (error instanceof Error ? error.message : String(error)),
        { cause: error },
      );
    }
  }
  return __cached;
}
`;
      const bodies = {
        sqlite: `
export async function open(...args) {
  return __load().open(...args);
}
export default { open };
`,
        sqlite3: `
const __proxy = new Proxy(
  {},
  {
    get(_target, prop) {
      return __load()[prop];
    },
    has(_target, prop) {
      return prop in __load();
    },
  },
);
export default __proxy;
`,
        vectordb: `
export async function connect(...args) {
  const mod = __load();
  const connectFn = mod.connect ?? mod.default?.connect;
  return connectFn.apply(mod, args);
}
export default { connect };
`,
      };
      return { contents: header + bodies[pkg], loader: "js" };
    });
  },
};

try {
  const result = await esbuild.build({
    entryPoints: ["src/index.ts"],
    bundle: true,
    platform: "node",
    target: "node18",
    format: "esm",
    outfile: "dist/index.js",
    external,
    sourcemap: true,
    minify: !noMinify, // Use --no-minify flag to control minification
    metafile: true,
    plugins: [
      optionalDevtoolsPlugin,
      transformersJsStubPlugin,
      lazyNativeDepsPlugin,
    ],

    // Handle .js extensions in imports
    resolveExtensions: [".ts", ".tsx", ".js", ".jsx", ".json"],

    // Handle TypeScript paths and local packages
    alias: {
      "@continuedev/sdk": resolve(
        __dirname,
        "../../packages/continue-sdk/typescript",
      ),
      "@continuedev/config-yaml": resolve(
        __dirname,
        "../../packages/config-yaml/dist/index.js",
      ),
      "@continuedev/openai-adapters": resolve(
        __dirname,
        "../../packages/openai-adapters/dist/index.js",
      ),
      "@continuedev/config-types": resolve(
        __dirname,
        "../../packages/config-types/dist/index.js",
      ),
      core: resolve(__dirname, "../../core"),
      "@continuedev/fetch": resolve(
        __dirname,
        "../../packages/fetch/dist/index.js",
      ),
      "@continuedev/llm-info": resolve(
        __dirname,
        "../../packages/llm-info/dist/index.js",
      ),
      "@continuedev/terminal-security": resolve(
        __dirname,
        "../../packages/terminal-security/dist/index.js",
      ),
    },

    // Add banner to create require/__filename/__dirname for CommonJS packages
    banner: {
      js: cjsGlobalsBanner,
    },
  });

  // トークナイザの worker は別プロセスとして起動されるため、メインバンドルとは
  // 別に esbuild で自己完結化して dist/ へ出力する。
  // （素の .mjs をコピーすると workerpool / js-tiktoken が core/node_modules 側に
  // しか無く worker 側で解決できない）
  // asyncEncoder.ts が "dist/xxxWorkerPool.mjs" を参照するので、出力拡張子は .mjs に固定する。
  for (const workerName of ["llamaTokenizerWorkerPool", "tiktokenWorkerPool"]) {
    await esbuild.build({
      entryPoints: [resolve(__dirname, `../../core/llm/${workerName}.mjs`)],
      bundle: true,
      platform: "node",
      target: "node18",
      format: "esm",
      outfile: `dist/${workerName}.mjs`,
      external,
      sourcemap: true,
      minify: !noMinify,
      banner: {
        js: cjsGlobalsBanner,
      },
    });
  }
  console.log(
    "✓ Bundled tokenizer worker pools (llamaTokenizerWorkerPool.mjs, tiktokenWorkerPool.mjs)",
  );

  // Write metafile for analysis
  writeFileSync("dist/meta.json", JSON.stringify(result.metafile, null, 2));

  // Create wrapper script with shebang that explicitly runs the CLI
  // Note: We must call runCli(); a plain dynamic import will not execute the CLI.
  writeFileSync(
    "dist/cn.js",
    "#!/usr/bin/env node\nimport { runCli } from './index.js';\nawait runCli();\n",
  );
  // Copy worker files needed by JSDOM
  const workerSource = resolve(
    __dirname,
    "node_modules/jsdom/lib/jsdom/living/xhr/xhr-sync-worker.js",
  );
  const workerDest = resolve(__dirname, "dist/xhr-sync-worker.js");
  try {
    copyFileSync(workerSource, workerDest);
    console.log("✓ Copied xhr-sync-worker.js");
  } catch (error) {
    console.warn("Warning: Could not copy xhr-sync-worker.js:", error.message);
  }

  // Make the wrapper script executable
  chmodSync("dist/cn.js", 0o755);

  // Calculate bundle size
  const bundleSize = result.metafile.outputs["dist/index.js"].bytes;
  console.log(
    `✓ Build complete! Bundle size: ${(bundleSize / 1024 / 1024).toFixed(2)} MB`,
  );
} catch (error) {
  console.error("Build failed:", error);
  process.exit(1);
}
