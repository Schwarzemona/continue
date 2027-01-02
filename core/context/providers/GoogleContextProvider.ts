// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
} from "../../index.js";
import { BaseContextProvider } from "../index.js";
import {
  asFetchResponse,
  asRecord,
  isRecord,
  stringValue,
} from "../unknownValue.js";

type GoogleOptions = {
  serperApiKey?: string;
};

class GoogleContextProvider extends BaseContextProvider<GoogleOptions> {
  static description: ContextProviderDescription = {
    title: "google",
    displayTitle: "Google",
    description: "Google 検索結果を追加",
    type: "query",
  };

  private readonly _serperApiKey: string | undefined;

  constructor(options?: unknown) {
    const record = asRecord(options);
    super({
      ...record,
      serperApiKey: stringValue(record.serperApiKey),
    });
    this._serperApiKey = this.options.serperApiKey;
  }

  get deprecationMessage() {
    return "Google コンテキストプロバイダーは非推奨になりました。代わりに github.com/jae-jae/g-search-mcp の使用を検討してください。";
  }

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    const url = "https://google.serper.dev/search";

    const payload = JSON.stringify({ q: query });
    const headers = {
      "X-API-KEY": this._serperApiKey ?? "",
      "Content-Type": "application/json",
    };

    const response = asFetchResponse(
      await extras.fetch(url, {
        method: "POST",
        headers,
        body: payload,
      }),
    );

    if (!response.ok) {
      throw new Error(
        `Google 検索結果の取得に失敗しました: ${response.statusText}`,
      );
    }
    const results = await response.text();
    try {
      const parsed: unknown = JSON.parse(results);
      if (!isRecord(parsed)) {
        throw new Error("検索結果がオブジェクトではありません");
      }
      let content = `Google 検索: ${query}\n\n`;
      const answerBox: unknown = parsed.answerBox;

      if (isRecord(answerBox)) {
        content += `Answer Box (${String(answerBox.title)}): ${String(answerBox.answer)}\n\n`;
      }

      if (!Array.isArray(parsed.organic)) {
        throw new Error("検索結果に organic がありません");
      }
      for (const result of parsed.organic) {
        if (isRecord(result)) {
          content += `${stringValue(result.title) ?? ""}\n${stringValue(result.link) ?? ""}\n${stringValue(result.snippet) ?? ""}\n\n`;
        }
      }

      return [
        {
          content,
          name: "Google 検索",
          description: "Google 検索",
        },
      ];
    } catch (e) {
      throw new Error(`Google 検索結果の解析に失敗しました: ${results}`, {
        cause: e,
      });
    }
  }
}

export default GoogleContextProvider;
