// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { Prompt } from "@continuedev/config-yaml";
import type { SlashCommandWithSource } from "../..";

export function convertPromptBlockToSlashCommand(
  prompt: Prompt,
): SlashCommandWithSource {
  return {
    name: prompt.name,
    description: prompt.description ?? "",
    prompt: prompt.prompt,
    source: "yaml-prompt-block",
    sourceFile: prompt.sourceFile,
  };
}
