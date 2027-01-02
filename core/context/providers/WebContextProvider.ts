// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { BaseContextProvider } from "..";
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
  ContinueConfig,
  FetchFunction,
} from "../..";
import {
  asFetchResponse,
  asRecord,
  isRecord,
  stringValue,
} from "../unknownValue.js";

/** 自前で用意した検索サーバーが返す1件の検索結果 */
interface WebSearchResult {
  title: string;
  url: string;
  desc: string;
  content: string;
}

/** Web検索リクエストでクエリを入れるJSONキー名の既定値（koboldcpp互換） */
export const DEFAULT_WEB_SEARCH_QUERY_PARAM = "q";

/**
 * 自前サーバーへの検索リクエスト。
 * 契約: POST { url } body { [queryParam]: query } -> [{ title, url, desc, content }]
 * queryParamはサーバー側の仕様に合わせて変更できる（既定 "q"、空文字は既定へ戻す）。
 */
export const fetchSearchResults = async (
  query: string,

  url: string,
  fetchFn: FetchFunction,
  queryParam: string = DEFAULT_WEB_SEARCH_QUERY_PARAM,
): Promise<ContextItem[]> => {
  const param = queryParam.trim() || DEFAULT_WEB_SEARCH_QUERY_PARAM;
  const resp = asFetchResponse(
    await fetchFn(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ [param]: query }),
    }),
  );

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`ウェブのコンテキスト取得に失敗しました: ${text}`);
  }

  const json: unknown = await resp.json();
  if (!Array.isArray(json)) {
    throw new Error("ウェブ検索サーバーの応答が配列ではありません");
  }
  const results: WebSearchResult[] = json.filter(isRecord).map((result) => ({
    title: stringValue(result.title) ?? "",
    url: stringValue(result.url) ?? "",
    desc: stringValue(result.desc) ?? "",
    content: stringValue(result.content) ?? "",
  }));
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

function getWebProviderOptions(
  config: ContinueConfig,
): Record<string, unknown> | undefined {
  const provider = config.contextProviders.find(
    (p) => p.description.title === "web",
  );
  const candidate: unknown = provider;
  return isRecord(candidate) && isRecord(candidate.options)
    ? candidate.options
    : undefined;
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

/**
 * 検索サーバーの URL を解決する。
 * globalContextのsharedConfig由来の experimental.webSearchUrl が正で、
 * 未設定の場合は @web コンテキストプロバイダーの options.url へ
 * フォールバックする（後方互換）。
 * searchWeb ツールなど、provider の外から URL が必要な箇所でも使用する。
 */
export function getWebSearchUrl(config: ContinueConfig): string | undefined {
  return (
    nonEmptyString(config.experimental?.webSearchUrl) ??
    nonEmptyString(getWebProviderOptions(config)?.url)
  );
}

/**
 * 検索リクエストのJSONキー名を解決する。
 * sharedConfig由来の experimental.webSearchQueryParam が正で、
 * 未設定の場合は @web プロバイダーの options.queryParam、
 * それも無ければ既定の "q" を使う。
 */
export function getWebSearchQueryParam(config: ContinueConfig): string {
  return (
    nonEmptyString(config.experimental?.webSearchQueryParam) ??
    nonEmptyString(getWebProviderOptions(config)?.queryParam) ??
    DEFAULT_WEB_SEARCH_QUERY_PARAM
  );
}

type WebOptions = {
  url?: string;
  queryParam?: string;
};

export default class WebContextProvider extends BaseContextProvider<WebOptions> {
  constructor(options?: unknown) {
    const record = asRecord(options);
    super({
      ...record,
      url: stringValue(record.url),
      queryParam: stringValue(record.queryParam),
    });
  }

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
    // sharedConfig（GUIの「ウェブ検索」タブ）が正で、providerのparamsは後方互換
    const url =
      getWebSearchUrl(extras.config) ?? nonEmptyString(this.options.url);
    if (url === undefined || url === "") {
      throw new Error(
        "ウェブ検索サーバーのURLが未設定です。設定画面の「ウェブ検索」タブで、自前で用意した検索サーバーのURLを指定してください",
      );
    }
    const queryParam =
      nonEmptyString(extras.config.experimental?.webSearchQueryParam) ??
      nonEmptyString(this.options.queryParam) ??
      getWebSearchQueryParam(extras.config);
    return fetchSearchResults(extras.fullInput, url, extras.fetch, queryParam);
  }
}
