// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
// Adapted from SlashCommand extension (@tiptap/extension-mention/src/mention.ts)

import { Node } from "@tiptap/core";
import { PluginKey } from "@tiptap/pm/state";
import type { SuggestionOptions } from "@tiptap/suggestion";
import Suggestion from "@tiptap/suggestion";
import type { ComboBoxItem } from "../../types";

export interface SlashCommandOptions {
  suggestion: Omit<SuggestionOptions<ComboBoxItem, ComboBoxItem>, "editor">;
}

export const SlashCommand = Node.create<SlashCommandOptions>({
  name: "slash-command",

  addOptions() {
    return {
      suggestion: {
        allow: ({ editor }) =>
          // the first character is "/". we want to avoid slash commands when there is a space after it
          editor.getText().at(1) !== " ",
        char: "/",
        pluginKey: new PluginKey(this.name),
        startOfLine: true,
        command: ({ editor, range, props }) => {
          // First delete the slash character and any text after it
          editor.chain().focus().deleteRange(range).run();

          editor.commands.insertPrompt(props);
        },
      },
    };
  },

  group: "inline",
  inline: true,
  selectable: false,
  atom: true,

  // We don't need attributes since we won't be rendering any node
  addAttributes() {
    return {};
  },

  // No need to parse HTML since we're not rendering anything
  parseHTML() {
    return [];
  },

  addProseMirrorPlugins() {
    return [
      Suggestion({
        editor: this.editor,
        ...this.options.suggestion,
      }),
    ];
  },
});
