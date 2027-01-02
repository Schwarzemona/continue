// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
} from "../../index.js";
import { BaseContextProvider } from "../index.js";

class GoogleContextProvider extends BaseContextProvider {
  static description: ContextProviderDescription = {
    title: "google",
    displayTitle: "Google",
    description: "Google 検索結果を追加",
    type: "query",
  };

  private readonly _serperApiKey: string;

  constructor(options: { serperApiKey: string }) {
    super(options);
    this._serperApiKey = options.serperApiKey;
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
      "X-API-KEY": this._serperApiKey,
      "Content-Type": "application/json",
    };

    const response = await extras.fetch(url, {
      method: "POST",
      headers,
      body: payload,
    });

    if (response.ok !== true) {
      throw new Error(
        `Google 検索結果の取得に失敗しました: ${response.statusText}`,
      );
    }
    const results = await response.text();
    try {
      const parsed = JSON.parse(results);
      let content = `Google 検索: ${query}\n\n`;
      const answerBox: unknown = parsed.answerBox;

      if (typeof answerBox === "object" && answerBox !== null) {
        const { title, answer } = answerBox as {
          title?: unknown;
          answer?: unknown;
        };
        content += `Answer Box (${String(title)}): ${String(answer)}\n\n`;
      }

      for (const result of parsed.organic) {
        content += `${result.title}\n${result.link}\n${result.snippet}\n\n`;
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
