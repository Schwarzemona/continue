// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { BaseContextProvider } from "../";
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
} from "../../";
import {
  parseRetrievalProviderOptions,
  retrieveContextItemsFromEmbeddings,
  type RetrievalProviderOptions,
} from "../retrieval/retrieval";

class CodebaseContextProvider extends BaseContextProvider<RetrievalProviderOptions> {
  static description: ContextProviderDescription = {
    title: "codebase",
    displayTitle: "コードベース",
    description: "関連するファイルを自動的に見つける",
    type: "normal",
    renderInlineAs: "",
    dependsOnIndexing: ["embeddings", "chunk"],
  };

  constructor(options?: unknown) {
    super(parseRetrievalProviderOptions(options));
  }

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    return retrieveContextItemsFromEmbeddings(extras, this.options, undefined);
  }
  async load(): Promise<void> {
    // no-op: 索引の構築・更新は CodebaseIndexer が担当するため、provider 側の起動時処理は持たない
  }
}

export default CodebaseContextProvider;
