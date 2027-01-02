// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { SlashCommandDescWithSource } from "core";
import type { IIdeMessenger } from "../../../../context/IdeMessenger";

export async function renderMcpPrompt(
  command: SlashCommandDescWithSource,
  ideMessenger: IIdeMessenger,
  userInput?: string,
) {
  // TODO add support for mcp prompt args using command.mcpArgs
  const args: Record<string, string> = {};
  if (command.mcpArgs) {
    command.mcpArgs.forEach((arg, _i) => {
      args[arg.name] = "";
    });
  }
  if (command.mcpServerName === undefined || command.mcpServerName === "") {
    throw new Error(
      `MCP プロンプト ${command.name} にサーバー名が設定されていません`,
    );
  }
  const response = await ideMessenger.request("mcp/getPrompt", {
    serverName: command.mcpServerName,
    promptName: command.name,
    args,
  });
  if (response.status === "success") {
    let renderedPrompt = response.content.prompt;
    if (userInput !== undefined && userInput !== "") {
      renderedPrompt += `\n\n${userInput}`;
    }
    return renderedPrompt;
  }
  throw new Error(
    `スラッシュコマンド ${command.name} の MCP プロンプトを取得できませんでした`,
  );
}
