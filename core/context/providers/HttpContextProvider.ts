// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import isLocalhost from "is-localhost-ip";
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
  IDE,
} from "../../index.js";
import { getErrorMessage } from "../../util/errors";
import { BaseContextProvider } from "../index.js";

// options は設定由来の any のため、文字列として使える値だけを取り出す
function optionString(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

class HttpContextProvider extends BaseContextProvider {
  static description: ContextProviderDescription = {
    title: "http",
    displayTitle: "HTTP",
    description: "カスタムサーバーからコンテキスト項目を取得",
    type: "normal",
    renderInlineAs: "",
  };

  private async getWorkspacePath(ide: IDE, url: URL) {
    try {
      const currentFile = await ide.getCurrentFile();
      // `isLocalhost` actually also returns true for other local addresses, not just localhost
      return (await isLocalhost(url.hostname))
        ? (await ide.getWorkspaceDirs()).find((workspaceDirectory) => {
            return currentFile?.path.startsWith(workspaceDirectory) === true;
          })
        : undefined;
    } catch (_e) {
      return undefined;
    }
  }

  override get description(): ContextProviderDescription {
    return {
      title:
        optionString(this.options.title) ??
        HttpContextProvider.description.title,
      displayTitle:
        optionString(this.options.displayTitle) ??
        optionString(this.options.name) ??
        HttpContextProvider.description.displayTitle,
      description:
        optionString(this.options.description) ??
        HttpContextProvider.description.description,
      type: HttpContextProvider.description.type,
      renderInlineAs:
        optionString(this.options.renderInlineAs) ??
        HttpContextProvider.description.renderInlineAs,
    };
  }

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    const parsedUrl = new URL(this.options.url);
    const response = await extras.fetch(parsedUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(typeof this.options.headers === "object" &&
        this.options.headers !== null
          ? this.options.headers
          : {}),
      },
      body: JSON.stringify({
        query: query || "",
        fullInput: extras.fullInput,
        options: this.options.options,
        workspacePath: await this.getWorkspacePath(extras.ide, parsedUrl),
      }),
    });

    const json = await response.json();

    try {
      const createContextItem = (item: any) => ({
        description: item.description ?? "HTTP コンテキスト項目",
        content: item.content ?? "",
        name: item.name ?? this.options.title ?? "HTTP",
        // uri が null / 未設定のときはそのまま残す（従来の `item.uri && {...}` と同じ）
        uri:
          typeof item.uri === "object" && item.uri !== null
            ? {
                type: item.uri.type,
                value: item.uri.value,
              }
            : item.uri,
      });

      return Array.isArray(json)
        ? json.map(createContextItem)
        : [createContextItem(json)];
    } catch (e) {
      console.warn(
        `Failed to parse response from custom HTTP context provider.\nError:\n${getErrorMessage(e)}\nResponse from server:\n`,
        json,
      );
      return [];
    }
  }
}

export default HttpContextProvider;
