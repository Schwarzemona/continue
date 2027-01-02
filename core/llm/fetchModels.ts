// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { LLMClasses, llmFromProviderAndOptions } from "./llms/index.js";

export interface FetchedModel {
  name: string;
  modelId?: string;
  description?: string;
  icon?: string;
  contextLength?: number;
  maxTokens?: number;
  supportsTools?: boolean;
}

interface AnthropicModelEntry {
  id: string;
  display_name?: string;
  max_input_tokens?: number;
  max_tokens?: number;
}

interface GeminiModelEntry {
  name?: string;
  displayName?: string;
  inputTokenLimit?: number;
  outputTokenLimit?: number;
  supportedGenerationMethods?: string[];
}

// API 応答は形が保証されないため、unknown からフィールド単位で検証して取り出す
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function optionalNumber(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

function parseAnthropicModels(data: unknown): AnthropicModelEntry[] {
  if (!isRecord(data) || !Array.isArray(data.data)) {
    return [];
  }
  return data.data.flatMap((entry): AnthropicModelEntry[] => {
    if (!isRecord(entry) || typeof entry.id !== "string") {
      return [];
    }
    return [
      {
        id: entry.id,
        display_name: optionalString(entry.display_name),
        max_input_tokens: optionalNumber(entry.max_input_tokens),
        max_tokens: optionalNumber(entry.max_tokens),
      },
    ];
  });
}

function parseGeminiModels(data: unknown): GeminiModelEntry[] {
  if (!isRecord(data) || !Array.isArray(data.models)) {
    return [];
  }
  return data.models.flatMap((entry): GeminiModelEntry[] => {
    if (!isRecord(entry)) {
      return [];
    }
    return [
      {
        name: optionalString(entry.name),
        displayName: optionalString(entry.displayName),
        inputTokenLimit: optionalNumber(entry.inputTokenLimit),
        outputTokenLimit: optionalNumber(entry.outputTokenLimit),
        supportedGenerationMethods: Array.isArray(
          entry.supportedGenerationMethods,
        )
          ? entry.supportedGenerationMethods.filter(
              (method): method is string => typeof method === "string",
            )
          : undefined,
      },
    ];
  });
}

async function fetchAnthropicModels(apiKey?: string): Promise<FetchedModel[]> {
  const response = await fetch(
    "https://api.anthropic.com/v1/models?limit=100",
    {
      headers: {
        "x-api-key": apiKey ?? "",
        "anthropic-version": "2026-10-21",
      },
    },
  );
  if (!response.ok) {
    throw new Error(`Anthropic モデルの取得に失敗しました: ${response.status}`);
  }
  const data: unknown = await response.json();
  return parseAnthropicModels(data).map((m) => ({
    name: m.display_name ?? m.id,
    modelId: m.id,
    icon: "anthropic.png",
    contextLength: m.max_input_tokens,
    maxTokens: m.max_tokens,
    supportsTools: true,
  }));
}

async function fetchGeminiModels(
  apiKey?: string,
  apiBase?: string,
): Promise<FetchedModel[]> {
  const base =
    apiBase !== undefined && apiBase !== ""
      ? apiBase
      : "https://generativelanguage.googleapis.com/v1/";
  const url = new URL("models", base);
  url.searchParams.set("key", apiKey ?? "");
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Gemini モデルの取得に失敗しました: ${response.status}`);
  }
  const data: unknown = await response.json();
  return parseGeminiModels(data)
    .filter((m) => {
      const id: string = m.name?.replace("models/", "") ?? "";
      const methods: string[] = m.supportedGenerationMethods ?? [];
      return (
        !id.startsWith("gemini-2.0") &&
        !id.startsWith("gemma-") && // Gemma の推論は llama.cpp 側で担い、Gemini API では除外
        !id.startsWith("nano-banana") &&
        !id.startsWith("lyria") &&
        methods.includes("generateContent") &&
        !methods.includes("embedContent") &&
        !methods.includes("predict") &&
        !methods.includes("predictLongRunning") &&
        !methods.includes("bidiGenerateContent") &&
        !id.includes("tts") &&
        !id.includes("image") &&
        !id.includes("robotics") &&
        !id.includes("computer-use")
      );
    })
    .map((m) => ({
      name: m.displayName ?? m.name?.replace("models/", "") ?? "",
      modelId: m.name?.replace("models/", ""),
      icon: "gemini.png",
      contextLength: m.inputTokenLimit,
      maxTokens: m.outputTokenLimit,
      supportsTools: true,
    }));
}

async function fetchProviderModelsViaListModels(
  provider: string,
  apiKey?: string,
  apiBase?: string,
): Promise<FetchedModel[]> {
  try {
    const cls = LLMClasses.find((llm) => llm.providerName === provider);
    const defaultApiBase = cls?.defaultOptions?.apiBase;

    const llm = llmFromProviderAndOptions(provider, {
      apiKey,
      apiBase:
        apiBase !== undefined && apiBase !== "" ? apiBase : defaultApiBase,
      model: "",
    });
    const modelIds = await llm.listModels();
    return modelIds.map((id) => ({ name: id }));
  } catch (error) {
    throw new Error(
      `${provider} のモデル取得に失敗しました: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
}

export async function fetchModels(
  provider: string,
  apiKey?: string,
  apiBase?: string,
): Promise<FetchedModel[]> {
  switch (provider) {
    case "anthropic":
      return fetchAnthropicModels(apiKey);
    case "gemini":
      return fetchGeminiModels(apiKey, apiBase);
    default:
      return fetchProviderModelsViaListModels(provider, apiKey, apiBase);
  }
}
