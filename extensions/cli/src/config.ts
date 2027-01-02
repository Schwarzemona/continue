// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { AssistantUnrolled, ModelConfig } from "@continuedev/config-yaml";
import { mergeConfigYamlRequestOptions } from "@continuedev/config-yaml";
import type { BaseLlmApi, LLMConfig } from "@continuedev/openai-adapters";
import { constructLlmApi } from "@continuedev/openai-adapters";
import {
  Configuration,
  DefaultApi,
} from "@continuedev/sdk/dist/api/dist/index.js";

import type { AuthConfig } from "./auth/workos.js";
import { env } from "./env.js";
import { getUniqueId } from "./util/uniqueId.js";
import { getVersion } from "./version.js";

/**
 * Creates user-agent header value for CLI requests
 */
function getUserAgent(): string {
  const version = getVersion();
  return `Continue-CLI/${version}`;
}

/**
 * Merges user-agent header into request options
 */
function _mergeUserAgentIntoRequestOptions(
  requestOptions: ModelConfig["requestOptions"],
): ModelConfig["requestOptions"] {
  return {
    ...requestOptions,
    headers: {
      ...requestOptions?.headers,
      "user-agent": getUserAgent(),
      "x-continue-unique-id": getUniqueId(),
    },
  };
}

/**
 * Creates an LLM API instance from a ModelConfig and auth configuration
 */
export function createLlmApi(
  model: ModelConfig,
  _authConfig: AuthConfig,
  globalRequestOptions?: ModelConfig["requestOptions"],
): BaseLlmApi | null {
  const config = {
    provider: model.provider,
    apiKey: model.apiKey,
    apiBase: model.apiBase,
    // config.yaml 全体の requestOptions (caBundlePath 等) をモデル個別の
    // 下に敷く。GUI(core の modelConfigToBaseLLM) と同じマージで、
    // これが無いと全体に書いた証明書設定が CLI チャットだけ効かない。
    requestOptions: mergeConfigYamlRequestOptions(
      model.requestOptions,
      globalRequestOptions,
    ),
    env: model.env,
    // llama.cpp アダプター 등이サンプラー既定値(minP/topK/mirostat等)として使用するため、
    // モデル設定の completionOptions をそのまま渡す。
    completionOptions: model.defaultCompletionOptions,
  } as unknown as LLMConfig;

  return constructLlmApi(config) ?? null;
}

export function getLlmApi(
  assistant: AssistantUnrolled,
  authConfig: AuthConfig,
): [BaseLlmApi, ModelConfig] {
  if (!assistant.models || assistant.models.length === 0) {
    throw new Error("No models found in the configured assistant");
  }

  const model = assistant.models.find((candidateModel) => {
    // 設定由来のため要素がオブジェクトでない場合も防御する
    const candidate: unknown = candidateModel;
    if (typeof candidate !== "object" || candidate === null) {
      return false;
    }
    const roles: unknown = "roles" in candidate ? candidate.roles : undefined;
    return (
      ((typeof roles === "string" || Array.isArray(roles)) &&
        roles.includes("chat")) ||
      roles === undefined
    );
  });

  if (!model) {
    throw new Error(
      "No models with the chat role found in the configured assistant",
    );
  }

  const llmApi = createLlmApi(model, authConfig, assistant.requestOptions);

  if (!llmApi) {
    throw new Error(
      "Failed to initialize LLM. Please check your configuration.",
    );
  }

  return [llmApi, model];
}

export function getApiClient(
  accessToken: string | undefined | null,
): DefaultApi {
  return new DefaultApi(
    new Configuration({
      basePath: env.apiBase.replace(/\/$/, ""),
      accessToken: accessToken ?? undefined,
    }),
  );
}
