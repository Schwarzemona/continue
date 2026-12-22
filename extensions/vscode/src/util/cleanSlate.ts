// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md

import type { ExtensionContext } from "vscode";

/**
 * Clear all Continue-related artifacts to simulate a brand new user
 */
export function cleanSlate(_context: ExtensionContext) {
  // Commented just to be safe
  // // Remove ~/.continue
  // const continuePath = getContinueGlobalPath();
  // if (fs.existsSync(continuePath)) {
  //   fs.rmSync(continuePath, { recursive: true, force: true });
  // }
  // // Clear extension's globalState
  // context.globalState.keys().forEach((key) => {
  //   context.globalState.update(key, undefined);
  // });
}
