// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { BaseContextProvider } from "..";
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
  ContinueConfig,
  FetchFunction,
} from "../..";

/** 自前で用意した検索サーバーが返す1件の検索結果 */
interface WebSearchResult {
  title: string;
  url: string;
  desc: string;
  content: string;
}

/**
 * 自前サーバーへの検索リクエスト。
 * 契約: POST { url } body { q } -> [{ title, url, desc, content }]
 */
export const fetchSearchResults = async (
  query: string,

  url: string,
  fetchFn: FetchFunction,
): Promise<ContextItem[]> => {
  const resp = await fetchFn(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify({ q: query }),
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`ウェブのコンテキスト取得に失敗しました: ${text}`);
  }

  const results = (await resp.json()) as WebSearchResult[];
  return results.map((result) => ({
    name: result.title,
    description: result.desc,
    content: result.content,
    uri: {
      type: "url" as const,
      value: result.url,
    },
  }));
};

/**
 * 設定済みの web context provider から検索サーバーの URL を解決する。
 * searchWeb ツールなど、provider の外から URL が必要な箇所でも使用する。
 */
export function getWebSearchUrl(config: ContinueConfig): string | undefined {
  const provider = config.contextProviders.find(
    (p) => p.description.title === "web",
  );
  return (provider as any)?.options?.url as string | undefined;
}

export default class WebContextProvider extends BaseContextProvider {
  static description: ContextProviderDescription = {
    title: "web",
    displayTitle: "ウェブ",

    description: "ウェブを検索(自前サーバーの設定が必要)",
    type: "normal",
    renderInlineAs: "",
  };

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    const url = this.options.url ?? getWebSearchUrl(extras.config);
    if (!url) {
      throw new Error(
        "ウェブのコンテキストプロバイダーには url の設定が必要です(自前で用意した検索サーバーの URL を params に指定してください)",
      );
    }
    return await fetchSearchResults(extras.fullInput, url, extras.fetch);
  }
}
