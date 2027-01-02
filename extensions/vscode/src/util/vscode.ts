// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { machineIdSync } from "node-machine-id";
import * as URI from "uri-js";
import * as vscode from "vscode";

export function translate(range: vscode.Range, lines: number): vscode.Range {
  return new vscode.Range(
    range.start.line + lines,
    range.start.character,
    range.end.line + lines,
    range.end.character,
  );
}

export function getNonce() {
  let text = "";
  const possible =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  for (let i = 0; i < 32; i++) {
    text += possible.charAt(Math.floor(Math.random() * possible.length));
  }
  return text;
}

export function getExtensionUri(): vscode.Uri {
  const extension = vscode.extensions.getExtension("schwarzemona.sukedachi");
  if (!extension) {
    throw new Error(
      "拡張機能 'schwarzemona.sukedachi' が見つかりませんでした。アクティブ化されていない可能性があります",
    );
  }
  return extension.extensionUri;
}

export function getViewColumnOfFile(
  uri: vscode.Uri,
): vscode.ViewColumn | undefined {
  const uriString = uri.toString();
  for (const tabGroup of vscode.window.tabGroups.all) {
    for (const tab of tabGroup.tabs) {
      // Document tabs carry a vscode.Uri on `input.uri`; compare as URI strings.
      // Guard: some tab types (e.g. webviews) have no uri, and in some VS
      // Code versions input itself can be undefined, so guard both.
      const input = tab.input as { uri?: vscode.Uri } | undefined;
      const tabUri = input?.uri;
      if (tabUri && URI.equal(tabUri.toString(), uriString)) {
        return tabGroup.viewColumn;
      }
    }
  }
  return undefined;
}

export function getRightViewColumn(): vscode.ViewColumn {
  // When you want to place in the rightmost panel if there is already more than one, otherwise use Beside
  let column = vscode.ViewColumn.Beside;
  const columnOrdering = [
    vscode.ViewColumn.One,
    vscode.ViewColumn.Beside,
    vscode.ViewColumn.Two,
    vscode.ViewColumn.Three,
    vscode.ViewColumn.Four,
    vscode.ViewColumn.Five,
    vscode.ViewColumn.Six,
    vscode.ViewColumn.Seven,
    vscode.ViewColumn.Eight,
    vscode.ViewColumn.Nine,
  ];
  for (const tabGroup of vscode.window.tabGroups.all) {
    if (
      columnOrdering.indexOf(tabGroup.viewColumn) >
      columnOrdering.indexOf(column)
    ) {
      column = tabGroup.viewColumn;
    }
  }
  return column;
}

let showTextDocumentInProcess = false;

/**
 * Opens the given file in an editor and reveals the given range.
 *
 * If opening or showing the document fails, the returned promise rejects so
 * that callers (e.g. ApplyManager via "applyToFile") can surface the error
 * instead of waiting forever for the file to open.
 */
export async function openEditorAndRevealRange(
  uri: vscode.Uri,
  range?: vscode.Range,
  viewColumn?: vscode.ViewColumn,
  preview?: boolean,
): Promise<vscode.TextEditor> {
  const doc = await vscode.workspace.openTextDocument(uri);

  // An error is thrown mysteriously if you open two documents in parallel, hence this
  while (showTextDocumentInProcess) {
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  showTextDocumentInProcess = true;
  try {
    const existingViewColumn = getViewColumnOfFile(uri);
    const editor = await vscode.window.showTextDocument(doc, {
      viewColumn:
        existingViewColumn === undefined ||
        Number(existingViewColumn) === 0 ||
        Number.isNaN(existingViewColumn)
          ? viewColumn
          : existingViewColumn,
      preview,
    });
    if (range) {
      editor.revealRange(range);
    }
    return editor;
  } finally {
    // Always release the serialization flag, even on failure, so that
    // subsequent file opens are not blocked forever.
    showTextDocumentInProcess = false;
  }
}

export function getUniqueId() {
  const id = vscode.env.machineId;
  if (id === "someValue.machineId") {
    return machineIdSync();
  }
  return vscode.env.machineId;
}
