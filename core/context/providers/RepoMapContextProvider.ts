// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { BaseContextProvider } from "..";
import { asRecord, booleanValue } from "../unknownValue";
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
  ContextSubmenuItem,
  LoadSubmenuItemsArgs,
} from "../../";
import { walkDirs } from "../../indexing/walkDir";
import generateRepoMap from "../../util/generateRepoMap";
import {
  getShortestUniqueRelativeUriPaths,
  getUriPathBasename,
} from "../../util/uri";

const ENTIRE_PROJECT_ITEM: ContextSubmenuItem = {
  id: "entire-codebase",
  title: "コードベース全体",
  description: "コードベース全体を検索",
};

type RepoMapOptions = {
  includeSignatures?: boolean;
};

class RepoMapContextProvider extends BaseContextProvider<RepoMapOptions> {
  static description: ContextProviderDescription = {
    title: "repo-map",
    displayTitle: "リポジトリマップ",
    description: "フォルダを選択",
    type: "submenu",
  };

  constructor(options?: unknown) {
    const record = asRecord(options);
    super({
      ...record,
      includeSignatures: booleanValue(record.includeSignatures),
    });
  }

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    return [
      {
        name: "リポジトリマップ",
        description: "リポジトリ構造の概要",
        content: await generateRepoMap(extras.llm, extras.ide, {
          dirUris: query === ENTIRE_PROJECT_ITEM.id ? undefined : [query],
          outputRelativeUriPaths: true,
          // Doesn't ALWAYS depend on indexing, so not setting dependsOnIndexing = true, just checking for it
          includeSignatures:
            extras.config.disableIndexing === true
              ? false
              : (this.options.includeSignatures ?? true),
        }),
      },
    ];
  }

  async loadSubmenuItems(
    args: LoadSubmenuItemsArgs,
  ): Promise<ContextSubmenuItem[]> {
    const workspaceDirs = await args.ide.getWorkspaceDirs();
    const folders = await walkDirs(
      args.ide,
      {
        include: "dirs",
        source: "load submenu items - repo map",
      },
      workspaceDirs,
    );
    const withUniquePaths = getShortestUniqueRelativeUriPaths(
      folders,
      workspaceDirs,
    );

    return [
      ENTIRE_PROJECT_ITEM,
      ...withUniquePaths.map((folder) => ({
        id: folder.uri,
        title: getUriPathBasename(folder.uri),
        description: folder.uniquePath,
      })),
    ];
  }
}

export default RepoMapContextProvider;
