// File name: install-node-module.js
// © 2026 Schwarzemona All rights reserved.
const fs = require("fs");
const path = require("path");

const ncp = require("ncp").ncp;
const { rimrafSync } = require("rimraf");

const { execCmdSync } = require("../../../scripts/util");

/**
 * Installs a single package into a temporary directory and copies it back into
 * the current `node_modules`, so npm does not re-resolve the whole dependency
 * tree. `utils.js` and `install-copy-nodemodule.js` used to carry divergent
 * copies of this helper (the `/tmp` based one broke on Windows and leaked the
 * temporary directory), so both now use this single implementation.
 *
 * @param {string} packageName package to install, e.g. `@lancedb/vectordb-linux-x64-gnu`
 * @param {string} toCopy directory name inside `node_modules` to copy into, e.g. `@lancedb`
 */
async function installNodeModuleInTempDirAndCopyToCurrent(packageName, toCopy) {
  console.log(`Copying ${packageName} to ${toCopy}`);
  const adjustedName = packageName.replace(/@/g, "").replace("/", "-");
  const currentDir = process.cwd();
  // `extensions/vscode/tmp` is gitignored, and a cwd-relative path works on
  // Windows too (the previous `/tmp/...` hardcoding did not).
  const tempDir = path.join(
    currentDir,
    "tmp",
    `continue-node_modules-${adjustedName}`,
  );

  fs.mkdirSync(tempDir, { recursive: true });

  try {
    process.chdir(tempDir);

    execCmdSync(`npm init -y && npm i -f ${packageName} --no-save`);

    console.log(
      `Contents of: ${packageName}`,
      fs.readdirSync(path.join(tempDir, "node_modules", toCopy)),
    );

    // Without this it seems the file isn't completely written to disk
    // Ideally we validate file integrity in the validation at the end
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Remove the destination of the package we are (re)installing so that a
    // stale cached copy cannot survive. ncp's `clobber` option does not
    // reliably overwrite cached files.
    const packageSubdir = packageName.split("/").pop();
    const destDir = path.join(
      currentDir,
      "node_modules",
      toCopy,
      packageSubdir,
    );
    if (fs.existsSync(destDir)) {
      rimrafSync(destDir);
    }

    await new Promise((resolve, reject) => {
      ncp(
        path.join(tempDir, "node_modules", toCopy),
        path.join(currentDir, "node_modules", toCopy),
        { dereference: true },
        (error) => {
          if (error) {
            console.error(
              `[error] Error copying ${packageName} package`,
              error,
            );
            reject(error);
          } else {
            resolve();
          }
        },
      );
    });
  } finally {
    try {
      rimrafSync(tempDir);
    } catch (err) {
      console.warn("[warn] Failed to remove temp directory", tempDir, err);
    }

    // Return to the original directory
    process.chdir(currentDir);
  }
}

module.exports = {
  installNodeModuleInTempDirAndCopyToCurrent,
};
