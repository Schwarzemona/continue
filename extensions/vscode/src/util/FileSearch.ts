// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { IDE } from "core";
import { walkDirs } from "core/indexing/walkDir";
import { deduplicateArray, splitCamelCaseAndNonAlphaNumeric } from "core/util";
import MiniSearch from "minisearch";
import * as vscode from "vscode";

interface FileMiniSearchResult {
  relativePath: string;
  id: string;
}

// MiniSearch.getDefault は any を返すため、unknown で受けて形を検証する。
const defaultTokenize: unknown = MiniSearch.getDefault("tokenize");

function tokenizeWithDefault(text: string): string[] {
  if (typeof defaultTokenize !== "function") {
    return [];
  }
  const result: unknown = Reflect.apply(defaultTokenize, undefined, [text]);
  if (!Array.isArray(result)) {
    return [];
  }
  return result.filter((token): token is string => typeof token === "string");
}

/*
  id = file URI
*/
export class FileSearch {
  constructor(private readonly ide: IDE) {
    void this.initializeFileSearchState();
  }

  private readonly miniSearch = new MiniSearch<FileMiniSearchResult>({
    fields: ["relativePath", "id"],
    storeFields: ["relativePath", "id"],
    tokenize: (text) =>
      deduplicateArray(
        tokenizeWithDefault(text).concat(
          splitCamelCaseAndNonAlphaNumeric(text),
        ),
        (a, b) => a === b,
      ),
    searchOptions: {
      prefix: true,
      fuzzy: 2,
      fields: ["relativePath"],
    },
  });
  private async initializeFileSearchState() {
    const results = await walkDirs(this.ide, {
      source: "file search initialization",
    });
    this.miniSearch.addAll(
      results.flat().map((uri) => ({
        id: uri,
        relativePath: vscode.workspace.asRelativePath(uri),
      })),
    );
  }

  public search(query: string): FileMiniSearchResult[] {
    return this.miniSearch.search(query) as unknown as FileMiniSearchResult[];
  }
}
