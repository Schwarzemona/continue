// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { CustomCommand, SlashCommandWithSource } from "../..";

export function convertCustomCommandToSlashCommand(
  customCommand: CustomCommand,
): SlashCommandWithSource {
  const commandName = customCommand.name.startsWith("/")
    ? customCommand.name.substring(1)
    : customCommand.name;
  return {
    name: commandName,
    description: customCommand.description ?? "",
    prompt: customCommand.prompt,
    source: "json-custom-command",
    sourceFile: customCommand.sourceFile,
  };
}
