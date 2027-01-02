// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { Readability } from "@mozilla/readability";
import { JSDOM } from "jsdom";
import { NodeHtmlMarkdown } from "node-html-markdown";

import { BaseContextProvider } from "../";
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
  FetchFunction,
} from "../../index.js";
import { fetchFavicon } from "../../util/fetchFavicon";
import { asFetchResponse } from "../unknownValue.js";

class URLContextProvider extends BaseContextProvider {
  static description: ContextProviderDescription = {
    title: "url",
    displayTitle: "URL",
    description: "指定されたURLのウェブページを参照",
    type: "query",
  };

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    return getUrlContextItems(query, extras.fetch);
  }
}

export default URLContextProvider;

export async function getUrlContextItems(
  query: string,
  fetchFn: FetchFunction,
): Promise<ContextItem[]> {
  const url = new URL(query);
  const icon = await fetchFavicon(url);
  const resp = asFetchResponse(await fetchFn(url));

  // Check if the response is not OK
  if (!resp.ok) {
    throw new Error(
      `HTTPエラーが発生しました: ${resp.status} ${resp.statusText}`,
    );
  }

  const html = await resp.text();

  const dom = new JSDOM(html);
  const reader = new Readability(dom.window.document);
  const article: unknown = reader.parse();
  const articleRecord =
    typeof article === "object" && article !== null
      ? (article as Record<string, unknown>)
      : undefined;
  const content =
    typeof articleRecord?.content === "string" ? articleRecord.content : "";
  const markdown = NodeHtmlMarkdown.translate(
    content,
    {},
    undefined,
    undefined,
  );

  const title =
    typeof articleRecord?.title === "string" && articleRecord.title !== ""
      ? articleRecord.title
      : url.pathname;

  return [
    {
      icon,
      description: url.toString(),
      content: markdown,
      name: title,
      uri: {
        type: "url",
        value: url.toString(),
      },
    },
  ];
}
