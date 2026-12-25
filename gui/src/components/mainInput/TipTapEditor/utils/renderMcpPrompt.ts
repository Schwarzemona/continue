// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { SlashCommandDescWithSource } from "core";
import type { IIdeMessenger } from "../../../../context/IdeMessenger";

export async function renderMcpPrompt(
  command: SlashCommandDescWithSource,
  ideMessenger: IIdeMessenger,
  userInput?: string,
) {
  // TODO add support for mcp prompt args using command.mcpArgs
  const args: { [key: string]: string } = {};
  if (command.mcpArgs) {
    command.mcpArgs.forEach((arg, _i) => {
      args[arg.name] = "";
    });
  }
  if (!command.mcpServerName) {
    throw new Error(
      `MCP prompt ${command.name} does not have a server name configured`,
    );
  }
  const response = await ideMessenger.request("mcp/getPrompt", {
    serverName: command.mcpServerName,
    promptName: command.name,
    args: args,
  });
  if (response.status === "success") {
    let renderedPrompt = response.content.prompt;
    if (userInput) {
      renderedPrompt += `\n\n${userInput}`;
    }
    return renderedPrompt;
  } else {
    throw new Error(
      `Failed to get MCP prompt for slash command ${command.name}`,
    );
  }
}
