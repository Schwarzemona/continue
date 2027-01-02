// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { FromWebviewProtocol } from "core/protocol";
import type { SuccessWebviewSingleMessage } from "core/protocol/util";
import { use, useCallback, useEffect, useState } from "react";
import { IdeMessengerContext } from "../context/IdeMessenger";

/**
 * Generic hook for making IDE messenger requests with automatic error handling and refresh capability
 */
// メッセージ種別+入力ごとの結果キャッシュ。コードブロックのツールバーのように
// 再マウントされやすい場所で、前回結果を即座に復元して
// ボタン(作成/適用)のちらつきを防ぐ
const responseCache = new Map<string, unknown>();

export function useIdeMessengerRequest<T extends keyof FromWebviewProtocol>(
  messageType: T,
  data: FromWebviewProtocol[T][0] | null,
) {
  const ideMessenger = use(IdeMessengerContext);
  const cacheKey = `${String(messageType)}:${JSON.stringify(data ?? null)}`;
  const [result, setResult] = useState<
    SuccessWebviewSingleMessage<FromWebviewProtocol[T][1]>["content"] | null
  >(() => responseCache.get(cacheKey) ?? null);
  const [isLoading, setIsLoading] = useState(false);

  const makeRequest = useCallback(async () => {
    // null が「リクエストしない」合図。falsy な入力も従来どおり送らない
    const hasData = Boolean(data);
    if (!hasData) {
      setResult(null);
      return;
    }

    setIsLoading(true);
    try {
      const response = await ideMessenger.request(messageType, data);
      if (response.status === "success") {
        setResult(response.content);
        responseCache.set(cacheKey, response.content);
      } else {
        console.error(`Error in ${messageType} request:`, response.error);
        setResult(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, [data, messageType, cacheKey, ideMessenger]);

  useEffect(() => {
    void makeRequest();
  }, [makeRequest]);

  return { result, isLoading, refresh: makeRequest };
}
