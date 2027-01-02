// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { providers } from "../pages/AddNewModel/configs/providers";

export interface ErrorAnalysis {
  parsedError: string;
  statusCode?: number;
  message?: string;
  modelTitle?: string;
  providerName?: string;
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
    const parsed: unknown = JSON.parse(msg);
    if (typeof parsed === "object" && parsed !== null) {
      const record = parsed as Record<string, unknown>;
      if (record.error !== undefined && record.error !== null) {
        return JSON.stringify(record.error);
      }
      if (record.message !== undefined && record.message !== null) {
        return JSON.stringify(record.message);
      }
    }
    return msg;
  } catch (_e) {
    return msg;
  }
}

// プロバイダー種別・ステータスコード・カスタムメッセージ判定を一箇所で行うため complexity 37。
// 分割は別作業とし、閾値超過を明示して許容する。
// eslint-disable-next-line complexity
export function analyzeError(
  error: unknown,
  selectedModel: {
    title?: string;
    provider?: string;
    underlyingProviderName?: string;
    apiKey?: string;
  } | null,
): ErrorAnalysis {
  const errorMessage =
    (typeof error === "object" && error !== null) || typeof error === "function"
      ? (error as { message?: unknown }).message
      : undefined;
  const parsedError = parseErrorMessage(
    typeof errorMessage === "string" ? errorMessage : "",
  );

  // Collect model information to display useful error info
  let modelTitle: string | undefined = "会話モデル";
  let providerName: string | undefined = "モデルプロバイダー";
  let apiKeyUrl: string | undefined = undefined;

  if (selectedModel) {
    modelTitle = selectedModel.title;
    providerName =
      selectedModel.provider ?? selectedModel.underlyingProviderName;

    // If there's a matching provider from add model form provider info
    // We can get more info
    const foundProvider = Object.values(providers).find(
      (p) =>
        p?.provider ===
        (selectedModel.provider ?? selectedModel.underlyingProviderName),
    );
    if (foundProvider) {
      providerName = foundProvider.title;
      if (
        foundProvider.apiKeyUrl !== undefined &&
        foundProvider.apiKeyUrl !== ""
      ) {
        apiKeyUrl = foundProvider.apiKeyUrl;
      }
    }
  }

  let message: undefined | string = undefined;
  let statusCode: undefined | number = undefined;

  // Attempt to get error message and status code from error
  if (
    error !== null &&
    (error instanceof Error || typeof error === "object") &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    message = error.message;
    const parts = message.split(" ");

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
  const errorText = `${lowerMessage} ${lowerParsedError}`;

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
      selectedModel?.apiKey !== undefined &&
      selectedModel.apiKey !== "" &&
      selectedModel.apiKey.includes("secrets.")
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

  // TLS 証明書エラー（自己署名証明書のローカルサーバー等）
  if (
    errorText.includes("unable to verify the first certificate") ||
    errorText.includes("unable to get local issuer certificate") ||
    errorText.includes("self-signed certificate") ||
    errorText.includes("self signed certificate") ||
    errorText.includes("depth_zero_self_signed_cert") ||
    errorText.includes("unable_to_verify_leaf_signature") ||
    errorText.includes("cert_has_expired") ||
    errorText.includes("certificate has expired") ||
    errorText.includes("err_tls_cert_altname_invalid")
  ) {
    customErrorMessage =
      "サーバーの TLS 証明書を検証できませんでした。自己署名証明書を使っている場合は、モデル設定の requestOptions.caBundlePath に CA 証明書ファイルのパスを指定してください。証明書の期限切れやホスト名の不一致も考えられます。検証を無効にする場合は requestOptions.verifySsl を false にできますが、通信相手を確認できなくなるため、信頼できる接続先でのみ使ってください。";
  }

  // 接続エラー（サーバー未起動・到達不可等）
  if (
    (customErrorMessage === undefined || customErrorMessage === "") &&
    (errorText.includes("econnrefused") ||
      errorText.includes("connection error") ||
      errorText.includes("fetch failed") ||
      errorText.includes("enotfound") ||
      errorText.includes("etimedout") ||
      errorText.includes("econnreset"))
  ) {
    customErrorMessage =
      "モデルサーバーに接続できませんでした。サーバーが起動しているか、モデル設定の apiBase（接続先 URL とポート）が正しいかを確認してください。";
  }

  // 402 Insufficient Balance
  if (statusCode === 402 || errorText.includes("insufficient balance")) {
    const providerLabel =
      providerName !== undefined && providerName !== ""
        ? providerName
        : "ご利用のプロバイダー";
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
