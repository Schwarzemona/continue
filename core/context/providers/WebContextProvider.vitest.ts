// File name: WebContextProvider.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { describe, expect, it, vi } from "vitest";

import WebContextProvider, {
  fetchSearchResults,
  getWebSearchUrl,
} from "./WebContextProvider";

describe("fetchSearchResults", () => {
  it("自前サーバーの応答をContextItemへ変換する", async () => {
    const fetchFn = vi.fn(async () => ({
      ok: true,
      json: async () => [
        {
          title: "タイトル",
          url: "https://example.com/a",
          desc: "説明",
          content: "本文",
        },
      ],
    }));

    const items = await fetchSearchResults(
      "検索語",
      "https://my-server.example/search",
      fetchFn as any,
    );

    expect(fetchFn).toHaveBeenCalledWith("https://my-server.example/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ q: "検索語" }),
    });
    expect(items).toEqual([
      {
        name: "タイトル",
        description: "説明",
        content: "本文",
        uri: { type: "url", value: "https://example.com/a" },
      },
    ]);
  });

  it("応答が失敗の場合はエラーを投げる", async () => {
    const fetchFn = vi.fn(async () => ({
      ok: false,
      text: async () => "サーバー障害",
    }));

    await expect(
      fetchSearchResults(
        "q",
        "https://my-server.example/search",
        fetchFn as any,
      ),
    ).rejects.toThrow("ウェブのコンテキスト取得に失敗しました");
  });
});

describe("getWebSearchUrl", () => {
  it("web providerのparamsからurlを解決する", () => {
    const config = {
      contextProviders: [
        { description: { title: "web" }, options: { url: "https://s/x" } },
      ],
    } as any;
    expect(getWebSearchUrl(config)).toBe("https://s/x");
  });

  it("web providerが未設定の場合はundefined", () => {
    expect(getWebSearchUrl({ contextProviders: [] } as any)).toBeUndefined();
  });
});

describe("WebContextProvider", () => {
  it("url未設定の場合は分かりやすいエラーを投げる", async () => {
    const provider = new WebContextProvider({});
    await expect(
      provider.getContextItems("", {
        fullInput: "test",
        fetch: vi.fn(),
        config: { contextProviders: [] },
      } as any),
    ).rejects.toThrow("url の設定が必要");
  });

  it("paramsのurlを用いて検索する", async () => {
    const provider = new WebContextProvider({
      url: "https://my-server.example/search",
    });
    const fetchFn = vi.fn(async () => ({
      ok: true,
      json: async () => [],
    }));
    const items = await provider.getContextItems("", {
      fullInput: "hello",
      fetch: fetchFn,
      config: { contextProviders: [] },
    } as any);
    expect(items).toEqual([]);
    expect(fetchFn).toHaveBeenCalledWith(
      "https://my-server.example/search",
      expect.objectContaining({
        body: JSON.stringify({ q: "hello" }),
      }),
    );
  });
});
