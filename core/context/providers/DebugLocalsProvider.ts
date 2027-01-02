// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
  ContextSubmenuItem,
  LoadSubmenuItemsArgs,
} from "../../index.js";
import { BaseContextProvider } from "../index.js";
import { asRecord, numberValue } from "../unknownValue.js";

type DebugLocalsOptions = {
  stackDepth?: number;
};

class DebugLocalsProvider extends BaseContextProvider<DebugLocalsOptions> {
  static description: ContextProviderDescription = {
    title: "debugger",
    displayTitle: "デバッガー",
    description: "ローカル変数",
    type: "submenu",
    renderInlineAs: "",
  };

  constructor(options?: unknown) {
    const record = asRecord(options);
    super({
      ...record,
      stackDepth: numberValue(record.stackDepth),
    });
  }

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    // Assuming that the query is a number
    const localVariables = await extras.ide.getDebugLocals(Number(query));
    const threadIndex = Number(query);
    const thread = (await extras.ide.getAvailableThreads()).find(
      (candidate) => candidate.id === threadIndex,
    );
    const callStacksSources = await extras.ide.getTopLevelCallStackSources(
      threadIndex,
      this.options.stackDepth !== undefined && this.options.stackDepth !== 0
        ? this.options.stackDepth
        : 3,
    );
    const callStackContents = callStacksSources.reduce(
      (acc, source, index) =>
        `${acc}\n\ncall stack ${index}\n\`\`\`\n${source}\n\`\`\``,
      "",
    );
    return [
      {
        description: "ローカル変数の値、名前、および型の情報",
        content:
          `これは一時停止中のスレッドです: ${thread?.name}\n` +
          `現在のローカル変数の内容: \n${localVariables}.\n` +
          `現在のトップレベルのコールスタック: ${callStackContents}`,
        name: "デバッガー",
      },
    ];
  }

  async loadSubmenuItems(
    args: LoadSubmenuItemsArgs,
  ): Promise<ContextSubmenuItem[]> {
    const threads = await args.ide.getAvailableThreads();

    return threads.map((thread) => ({
      id: `${thread.id}`,
      title: thread.name,
      description: `${thread.id}`,
    }));
  }
}

export default DebugLocalsProvider;
