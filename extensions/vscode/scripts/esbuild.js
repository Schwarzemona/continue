// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
const fs = require("fs");
const path = require("path");

const { writeBuildTimestamp } = require("./utils");

const esbuild = require("esbuild");

const flags = process.argv.slice(2);

const esbuildConfig = {
  entryPoints: ["src/extension.ts"],
  bundle: true,
  outfile: "out/extension.js",
  external: ["vscode", "esbuild", "./xhr-sync-worker.js"],
  format: "cjs",
  platform: "node",
  sourcemap: flags.includes("--sourcemap"),
  loader: {
    ".node": "file",
  },

  // To allow import.meta.path for transformers.js
  // https://github.com/evanw/esbuild/issues/1492#issuecomment-893144483
  inject: ["./scripts/importMetaUrl.js"],
  define: { "import.meta.url": "importMetaUrl" },
  supported: { "dynamic-import": false },

  // transformers.js guards with a bare `typeof import.meta !== "undefined"`
  // (vendor .../src/utils/hub/utils.js). Only `import.meta.url` is read and the
  // define above already rewrites it, so the remaining bare reference is inert
  // and the empty-import-meta warning is noise.
  logOverride: { "empty-import-meta": "silent" },
  metafile: true,
  plugins: [
    {
      name: "huggingface-tokenizers-vendor",
      setup(build) {
        build.onResolve({ filter: /^@huggingface\/tokenizers$/ }, () => ({
          path: path.resolve(
            __dirname,
            "../../../core/vendor/modules/@huggingface/tokenizers/dist/tokenizers.cjs",
          ),
        }));
      },
    },
    {
      name: "sharp-stub",
      setup(build) {
        build.onResolve({ filter: /^sharp$/ }, () => ({
          path: "sharp",
          namespace: "sharp-stub",
        }));
        build.onLoad({ filter: /.*/, namespace: "sharp-stub" }, () => ({
          contents:
            'export default function sharp() { throw new Error("Image processing is not supported in this Continue build."); }',
          loader: "js",
        }));
      },
    },
    {
      name: "onnxruntime-node-binding",
      setup(build) {
        build.onLoad(
          { filter: /onnxruntime-node[\\/]dist[\\/]binding\.js$/ },
          async (args) => {
            const contents = await fs.promises.readFile(args.path, "utf8");
            const originalRequire =
              "require(`../bin/napi-v6/${process.platform}/${process.arch}/onnxruntime_binding.node`)";
            const runtimeRequire =
              'require(require("path").join(__dirname, "..", "bin", "napi-v6", process.platform, process.arch, "onnxruntime_binding.node"))';

            if (!contents.includes(originalRequire)) {
              console.warn(
                `Warning: Could not patch onnxruntime-node native binding require in ${args.path}`,
              );
              return { contents, loader: "js" };
            }

            return {
              contents: contents.replace(originalRequire, runtimeRequire),
              loader: "js",
            };
          },
        );
      },
    },
    {
      name: "on-end-plugin",
      setup(build) {
        build.onEnd((result) => {
          if (result.errors.length > 0) {
            console.error("Build failed with errors:", result.errors);
            throw new Error(result.errors);
          } else {
            try {
              fs.writeFileSync(
                "./build/meta.json",
                JSON.stringify(result.metafile, null, 2),
              );
            } catch (e) {
              console.error("Failed to write esbuild meta file", e);
            }
            console.log("VS Code Extension esbuild complete"); // used verbatim in vscode tasks to detect completion
          }
        });
      },
    },
  ],
};

void (async () => {
  // Create .buildTimestamp.js before starting the first build
  writeBuildTimestamp();
  // Bundles the extension into one file
  if (flags.includes("--watch")) {
    const ctx = await esbuild.context(esbuildConfig);
    await ctx.watch();
  } else if (flags.includes("--notify")) {
    const outFile = esbuildConfig.outfile;

    // The watcher automatically notices changes to source files
    // so the only thing it needs to be notified about is if the
    // output file gets removed.
    if (fs.existsSync(outFile)) {
      console.log("VS Code Extension esbuild up to date");
      return;
    }

    fs.watchFile(outFile, (current) => {
      if (current.size > 0) {
        console.log("VS Code Extension esbuild rebuild complete");
        fs.unwatchFile(outFile);
        process.exit(0);
      }
    });

    console.log("Triggering VS Code Extension esbuild rebuild...");
    writeBuildTimestamp();
  } else {
    await esbuild.build(esbuildConfig);
  }
})();
