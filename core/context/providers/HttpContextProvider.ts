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
import {
  asFetchResponse,
  asRecord,
  isRecord,
  stringRecordValue,
  stringValue,
} from "../unknownValue.js";

// options は設定由来の any のため、文字列として使える値だけを取り出す
function optionString(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

type HttpOptions = {
  title?: string;
  displayTitle?: string;
  name?: string;
  description?: string;
  renderInlineAs?: string;
  url?: string;
  headers?: Record<string, string>;
  options?: unknown;
};

class HttpContextProvider extends BaseContextProvider<HttpOptions> {
  constructor(options?: unknown) {
    const record = asRecord(options);
    super({
      ...record,
      title: stringValue(record.title),
      displayTitle: stringValue(record.displayTitle),
      name: stringValue(record.name),
      description: stringValue(record.description),
      renderInlineAs: stringValue(record.renderInlineAs),
      url: stringValue(record.url),
      headers: stringRecordValue(record.headers),
      options: record.options,
    });
  }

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
    if (this.options.url === undefined || this.options.url === "") {
      throw new Error("HTTP コンテキストプロバイダーの url が未設定です");
    }
    const parsedUrl = new URL(this.options.url);
    const response = asFetchResponse(
      await extras.fetch(parsedUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(this.options.headers ?? {}),
        },
        body: JSON.stringify({
          query: query || "",
          fullInput: extras.fullInput,
          options: this.options.options,
          workspacePath: await this.getWorkspacePath(extras.ide, parsedUrl),
        }),
      }),
    );

    const json: unknown = await response.json();

    try {
      const createContextItem = (item: unknown): ContextItem => {
        const record = isRecord(item) ? item : {};
        const uri: unknown = record.uri;
        return {
          description:
            stringValue(record.description) ?? "HTTP コンテキスト項目",
          content: stringValue(record.content) ?? "",
          name: stringValue(record.name) ?? this.options.title ?? "HTTP",
          // uri が null のときはそのまま残す（従来の挙動。型上は
          // ContextItemUri | undefined だが、null を保持する既存テストがある）
          uri: isRecord(uri)
            ? {
                type:
                  uri.type === "url" || uri.type === "file" ? uri.type : "url",
                // value 欠損時は従来どおり undefined を残す
                value: stringValue(uri.value) as string,
              }
            : (uri as ContextItem["uri"]),
        };
      };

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
