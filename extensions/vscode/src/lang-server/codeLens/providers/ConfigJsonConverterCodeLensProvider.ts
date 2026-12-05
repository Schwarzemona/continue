// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import * as fs from "fs";

import { getConfigYamlPath } from "core/util/paths";
import * as vscode from "vscode";

export class ConfigJsonConverterCodeLensProvider
  implements vscode.CodeLensProvider
{
  public provideCodeLenses(
    document: vscode.TextDocument,
    _: vscode.CancellationToken,
  ): vscode.CodeLens[] | Thenable<vscode.CodeLens[]> {
    if (
      !document.uri.fsPath.includes(".continue") ||
      !document.uri.fsPath.endsWith("config.json")
    ) {
      return [];
    }

    if (fs.existsSync(getConfigYamlPath())) {
      return [];
    }

    return [
      new vscode.CodeLens(new vscode.Range(0, 0, 0, 0), {
        title: "config.jsonは非推奨予定です。config.yamlに変換してください",
        command: "continue.convertConfigJsonToConfigYaml",
      }),
    ];
  }
}
