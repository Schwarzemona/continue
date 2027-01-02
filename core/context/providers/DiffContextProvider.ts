// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
} from "../../index.js";
import { BaseContextProvider } from "../index.js";
import { asRecord, booleanValue } from "../unknownValue.js";

type DiffOptions = {
  includeUnstaged?: boolean;
};

class DiffContextProvider extends BaseContextProvider<DiffOptions> {
  static description: ContextProviderDescription = {
    title: "diff",
    displayTitle: "Git Diff",
    description: "現在の Git Diff を参照",
    type: "normal",
  };

  constructor(options?: unknown) {
    const record = asRecord(options);
    super({
      ...record,
      includeUnstaged: booleanValue(record.includeUnstaged),
    });
  }

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    const includeUnstaged = this.options.includeUnstaged ?? true;
    const diffs = await extras.ide.getDiff(includeUnstaged); // TODO use diff cache (currently cache always includes unstaged)
    return [
      {
        description: "現在の Git Diff",
        content:
          diffs.length === 0
            ? "現在、Git に変更はありません。"
            : `\`\`\`git diff\n${diffs.join("\n")}\n\`\`\``,
        name: "Git Diff",
      },
    ];
  }
}

export default DiffContextProvider;
