// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { IIdeMessenger } from "../../../context/IdeMessenger";
import type { ModelPackage } from "./models";
import { providers } from "./providers";

interface FetchedModel {
  name: string;
  modelId?: string;
  description?: string;
  icon?: string;
  contextLength?: number;
  maxTokens?: number;
  supportsTools?: boolean;
}

function modelParams(model: FetchedModel): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  if (
    model.contextLength !== undefined &&
    model.contextLength !== 0 &&
    !Number.isNaN(model.contextLength)
  )
    params.contextLength = model.contextLength;
  if (
    model.maxTokens !== undefined &&
    model.maxTokens !== 0 &&
    !Number.isNaN(model.maxTokens)
  ) {
    params.completionOptions = { maxTokens: model.maxTokens };
  }
  if (model.supportsTools === true) {
    params.capabilities = { tools: true };
  }
  return params;
}

function toGenericPackage(model: FetchedModel, provider: string): ModelPackage {
  const id = model.modelId ?? model.name;
  return {
    title: model.name,
    description: model.name,
    params: {
      title: model.name,
      model: id,
      ...modelParams(model),
    },
    isOpenSource: false,
    providerOptions: [provider],
  };
}

async function fetchModels(
  ideMessenger: IIdeMessenger,
  provider: string,
  apiKey?: string,
  apiBase?: string,
): Promise<FetchedModel[]> {
  const response = await ideMessenger.request("models/fetch", {
    provider,
    apiKey,
    apiBase,
  });
  if (response.status === "error") {
    return [];
  }
  // 外部メッセージ由来のため、型上は必須でも欠落があり得る
  const content = response.content as FetchedModel[] | null | undefined;
  if (content == null) {
    return [];
  }
  return content.sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchProviderModels(
  ideMessenger: IIdeMessenger,
  provider: string,
  apiKey: string,
  apiBase?: string,
): Promise<ModelPackage[]> {
  const fetched = await fetchModels(ideMessenger, provider, apiKey, apiBase);
  return fetched.map((m) => toGenericPackage(m, provider));
}

/**
 * llama.cpp で起動中のサーバーが提供するモデルをパッケージ一覧へ追加します。
 */
export async function initializeDynamicModels(ideMessenger: IIdeMessenger) {
  const llamacpp = providers["llama.cpp"];
  if (!llamacpp) {
    return;
  }
  try {
    const fetched = await fetchModels(ideMessenger, "llama.cpp");
    const packages = fetched.map((m) => toGenericPackage(m, "llama.cpp"));
    llamacpp.packages = [...llamacpp.packages, ...packages].filter(
      (p, i, arr) => arr.findIndex((q) => q.title === p.title) === i,
    );
  } catch (error) {
    console.error("Failed to initialize llama.cpp models:", error);
  }
}
