// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { providers } from "../pages/AddNewModel/configs/providers";

export interface ErrorAnalysis {
  parsedError: string;
  statusCode?: number;
  message?: string;
  modelTitle: string;
  providerName: string;
  apiKeyUrl?: string;
  helpUrl?: string;
  customErrorMessage?: string;
}

function parseErrorMessage(fullErrMsg: string): string {
  if (
    !fullErrMsg ||
    typeof fullErrMsg !== "string" ||
    !fullErrMsg.includes("\n\n")
  ) {
    return fullErrMsg;
  }

  const msg = fullErrMsg.split("\n\n").slice(1).join("\n\n");
  try {
    const parsed = JSON.parse(msg);
    if (parsed.error !== undefined && parsed.error !== null) {
      return JSON.stringify(parsed.error);
    }
    if (parsed.message !== undefined && parsed.message !== null) {
      return JSON.stringify(parsed.message);
    }
    return msg;
  } catch (e) {
    return msg;
  }
}

export function analyzeError(
  error: unknown,
  selectedModel: any,
): ErrorAnalysis {
  const errorMessage = (error as any)?.message;
  const parsedError = parseErrorMessage(
    typeof errorMessage === "string" ? errorMessage : "",
  );

  // Collect model information to display useful error info
  let modelTitle = "会話モデル";
  let providerName = "モデルプロバイダー";
  let apiKeyUrl: string | undefined = undefined;

  if (selectedModel) {
    modelTitle = selectedModel.title;
    providerName = selectedModel.underlyingProviderName;

    // If there's a matching provider from add model form provider info
    // We can get more info
    const foundProvider = Object.values(providers).find(
      (p) => p?.provider === selectedModel.underlyingProviderName,
    );
    if (foundProvider) {
      providerName = foundProvider.title;
      if (foundProvider.apiKeyUrl) {
        apiKeyUrl = foundProvider.apiKeyUrl;
      }
    }
  }

  let message: undefined | string = undefined;
  let statusCode: undefined | number = undefined;

  // Attempt to get error message and status code from error
  if (
    error &&
    (error instanceof Error || typeof error === "object") &&
    "message" in error &&
    typeof error["message"] === "string"
  ) {
    message = error["message"];
    const parts = message?.split(" ") ?? [];

    // Handle single word case (like "404")
    if (parts.length === 1) {
      const trimmed = parts[0].trim();
      if (trimmed !== "") {
        const code = Number(trimmed);
        if (!Number.isNaN(code)) {
          statusCode = code;
        }
      }
    } else if (parts.length > 1) {
      const status = parts[0] === "HTTP" ? parts[1] : parts[0];
      if (status) {
        const code = Number(status);
        if (!Number.isNaN(code)) {
          statusCode = code;
        }
      }
    }
  }

  let helpUrl: string | undefined = undefined;
  let customErrorMessage: string | undefined = undefined;

  const lowerMessage = (message ?? "").toLowerCase();
  const lowerParsedError = parsedError.toLowerCase();
  const errorText = lowerMessage + " " + lowerParsedError;

  // OpenAI organization verification error (reasoning summaries or streaming)
  const isOpenAI =
    errorText.includes("openai") ||
    (providerName ?? "").toLowerCase().includes("openai");
  if (
    isOpenAI &&
    (errorText.includes(
      "organization must be verified to generate reasoning summaries",
    ) ||
      errorText.includes("organization must be verified to stream"))
  ) {
    helpUrl =
      "https://help.openai.com/en/articles/10910291-api-organization-verification";
    customErrorMessage =
      "この機能を使用するには、OpenAI 組織の認証が必要です。回避するには、モデル設定に `useResponsesApi: false` を追加して /chat/completions エンドポイントを使用するか、ヘルプページから組織の認証を行ってください。";
  }

  // Invalid API key detection
  if (
    errorText.includes("incorrect api key provided") ||
    errorText.includes("invalid api key") ||
    errorText.includes("invalid x-api-key")
  ) {
    customErrorMessage =
      "このエラーは通常、API キーが実際に無効な場合に発生します。API キーの値を確認するか、新しいキーを試してください。";

    // Check if the key contains "secrets." indicating failed secret templating
    if (
      selectedModel?.apiKey &&
      String(selectedModel.apiKey).includes("secrets.")
    ) {
      customErrorMessage =
        "API キーのシークレットが見つかりません。apiKey をシークレットに追加するか、設定に直接指定してください。";
    }
  }

  // Missing authentication header (no API key configured)
  if (errorText.includes("missing bearer or basic authentication")) {
    helpUrl = "https://docs.continue.dev/reference#models";
    customErrorMessage =
      'リクエストに API キーが送信されませんでした。モデル設定に "apiKey" を追加してください。';
  }

  // Ollama tool call parsing failure (transient model output issue)
  if (errorText.includes("error parsing tool call")) {
    customErrorMessage =
      "このモデルは Ollama が解析できない無効なツール呼び出しを生成しました。 " +
      "これは既知の一時的な問題です。メッセージを再送して再試行できます。 " +
      '設定の実験的機能で "Only use system message tools" を有効にすると、Ollama のネイティブ ツール呼び出しパーサーを回避するため、これらのエラーを減らせる場合があります。';
  }

  // 402 Insufficient Balance
  if (statusCode === 402 || errorText.includes("insufficient balance")) {
    const providerLabel = providerName || "ご利用のプロバイダー";
    customErrorMessage = `${providerLabel} のアカウントのクレジットが不足しているようです。このモデルを使い続けるには、アカウントにチャージしてください。`;
  }

  return {
    parsedError,
    statusCode,
    message,
    modelTitle,
    providerName,
    apiKeyUrl,
    helpUrl,
    customErrorMessage,
  };
}
