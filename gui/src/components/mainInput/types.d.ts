// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ContextProviderDescription, SlashCommandSource } from "core";

export type ComboBoxItemType =
  "contextProvider" | "slashCommand" | "file" | "query" | "folder" | "action";

export interface ComboBoxSubAction {
  label: string;
  icon: string;
  action: (item: ComboBoxItem) => void;
}

export interface ComboBoxItem {
  title: string;
  description: string;
  id?: string;
  content?: string;
  type: ComboBoxItemType;
  contextProvider?: ContextProviderDescription;
  query?: string;
  label?: string;
  icon?: string;
  renderInlineAs?: string;
  action?: () => void;
  subActions?: ComboBoxSubAction[];
  slashCommandSource?: SlashCommandSource;
}
