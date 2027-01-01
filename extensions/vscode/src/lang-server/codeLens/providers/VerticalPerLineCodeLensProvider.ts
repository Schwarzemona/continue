// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import * as vscode from "vscode";

import type { VerticalDiffCodeLens } from "../../../diff/vertical/manager";

export class VerticalDiffCodeLensProvider implements vscode.CodeLensProvider {
  private readonly _eventEmitter: vscode.EventEmitter<void> =
    new vscode.EventEmitter<void>();

  onDidChangeCodeLenses: vscode.Event<void> = this._eventEmitter.event;

  public refresh(): void {
    this._eventEmitter.fire();
  }

  constructor(
    private readonly editorToVerticalDiffCodeLens: Map<
      string,
      VerticalDiffCodeLens[]
    >,
  ) {}

  public provideCodeLenses(
    document: vscode.TextDocument,
    _: vscode.CancellationToken,
  ): vscode.CodeLens[] | Thenable<vscode.CodeLens[]> {
    const uri = document.uri.toString();
    const blocks = this.editorToVerticalDiffCodeLens.get(uri);

    if (!blocks) {
      return [];
    }

    const codeLenses: vscode.CodeLens[] = [];

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      const start = new vscode.Position(block.start, 0);
      const range = new vscode.Range(
        start,
        start.translate(block.numGreen + block.numRed),
      );

      codeLenses.push(
        new vscode.CodeLens(range, {
          title: `承認`,
          command: "continue.acceptVerticalDiffBlock",
          arguments: [uri, i],
        }),
        new vscode.CodeLens(range, {
          title: `却下`,
          command: "continue.rejectVerticalDiffBlock",
          arguments: [uri, i],
        }),
      );
    }

    return codeLenses;
  }
}
