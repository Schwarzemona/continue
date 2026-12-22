// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
/**
 * @file Copy lancedb to the current directory. It is also intended to run as a child process.
 */

const { fork } = require("child_process");

const {
  installNodeModuleInTempDirAndCopyToCurrent,
} = require("./install-node-module");

process.on("message", (msg) => {
  installNodeModuleInTempDirAndCopyToCurrent(
    msg.payload.packageName,
    msg.payload.toCopy,
  )
    .then(() => process.send({ done: true }, () => process.exit(0)))
    .catch((error) => {
      console.error(error); // show the error in the parent process
      process.send({ error: true }, () => process.exit(1));
    });
});

/**
 * invoke a child process to install a node module into temporary directory and copy it over into node modules
 * @param {string} packageName the module to install and copy
 * @param {string} toCopy directory to copy into inside node modules
 */
async function installAndCopyNodeModules(packageName, toCopy) {
  const child = fork(__filename, { stdio: "inherit", cwd: process.cwd() });
  child.send({
    payload: {
      packageName,
      toCopy,
    },
  });

  return new Promise((resolve, reject) => {
    let settled = false;
    const settle = (fn) => {
      if (settled) {
        return;
      }
      settled = true;
      fn();
    };

    child.on("message", (msg) => {
      if (msg && msg.error) {
        // 子プロセスはエラー内容を stderr へ出力済み。理由を伴って reject し、
        // 呼び出し側(prepackage)で原因を追えるようにする。
        settle(() =>
          reject(new Error(`Failed to install and copy ${packageName}`)),
        );
      } else {
        settle(resolve);
      }
    });

    // 子がメッセージを出さずに終わると Promise が永久に unresolved になり、
    // ビルドがハングしていた。exit / error も必ず解決させる。
    child.on("error", (error) => {
      settle(() => reject(error));
    });
    child.on("exit", (code, signal) => {
      settle(() =>
        reject(
          new Error(
            `Installer process exited before reporting (code=${code}, signal=${signal}): ${packageName}`,
          ),
        ),
      );
    });
  });
}

module.exports = {
  installAndCopyNodeModules,
};
