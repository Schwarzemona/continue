// File name: embedModels.ts
// © 2026 Schwarzemona All rights reserved.
/**
 * CLI 設定（config.yaml の `models`）から embed / rerank ロールのモデルを取り、
 * core の `ILLM` として実体化する。
 *
 * - CLI のチャットモデルは ModelService が `createLlmApi`（openai-adapters）で
 *   拾うが、embed / rerank は core の retrieval が `ILLM.embed()` /
 *   `ILLM.rerank()` を直接呼ぶため、core 側の実体化経路
 *   （`llmsFromModelConfig`、VSCode 側の YAML 読み込みと同じもの）を使う。
 *   同じ経路を通すことで `embeddingId`（索引の artifactId）が VSCode 側で
 *   作成した索引と一致し、索引を共有できる。
 * - `llmsFromModelConfig` はプロバイダ実装群を引くため、静的 import せず
 *   Codebase ツール実行時にだけ動的 import する。
 * - VSCode 付属の `transformers.js` 埋め込みは CLI では使えない
 *   （core の YAML 読み込みでも vscode 以外では弾かれる）。未設定と同様に
 *   理由が分かる形で返し、「結果なし」と誤解させない。
 */
import type { ModelConfig } from "@continuedev/config-yaml";
import type { ContinueConfig, ILLM, ILLMLogger } from "core/index.js";

import { serviceContainer } from "../services/ServiceContainer.js";
import type {
  ConfigServiceState,
  ModelServiceState,
} from "../services/types.js";
import { SERVICE_NAMES } from "../services/types.js";
import { logger } from "../util/logger.js";

export type EmbedModelResolution =
  | { status: "ok"; embed: ILLM; rerank?: ILLM }
  | { status: "unconfigured" }
  | { status: "unsupported-provider"; provider: string }
  | { status: "instantiation-failed"; message: string };

/** `roles` に指定ロールを含む最初のモデルを返す。roles 未指定は embed 扱いしない。 */
export function findModelByRole(
  models: readonly (ModelConfig | null | undefined)[] | undefined,
  role: "embed" | "rerank",
): ModelConfig | undefined {
  return models?.find(
    (model): model is ModelConfig =>
      !!model && (model.roles?.includes(role) ?? false),
  );
}

/** 現在の CLI 設定のモデル一覧。ModelService 優先、無ければ ConfigService。 */
export function getCliAssistantModels(): ModelConfig[] {
  if (serviceContainer.isReady(SERVICE_NAMES.MODEL)) {
    const state = serviceContainer.getSync<ModelServiceState>(
      SERVICE_NAMES.MODEL,
    ).value;
    if (state?.assistant?.models) {
      return state.assistant.models.filter(
        (model): model is ModelConfig => !!model,
      );
    }
  }
  if (serviceContainer.isReady(SERVICE_NAMES.CONFIG)) {
    const state = serviceContainer.getSync<ConfigServiceState>(
      SERVICE_NAMES.CONFIG,
    ).value;
    if (state?.config?.models) {
      return state.config.models.filter(
        (model): model is ModelConfig => !!model,
      );
    }
  }
  return [];
}

/**
 * config.yaml 全体の requestOptions。モデル個別の下に敷くためのもので、
 * GUI(core) では全モデルへマージされる。CLI のチャット経路
 * (createLlmApi) と揃えて、埋め込み・リランクにも渡す。
 */
export function getCliAssistantRequestOptions():
  ModelConfig["requestOptions"] | undefined {
  if (serviceContainer.isReady(SERVICE_NAMES.MODEL)) {
    const state = serviceContainer.getSync<ModelServiceState>(
      SERVICE_NAMES.MODEL,
    ).value;
    if (state?.assistant) {
      return state.assistant.requestOptions;
    }
  }
  if (serviceContainer.isReady(SERVICE_NAMES.CONFIG)) {
    const state = serviceContainer.getSync<ConfigServiceState>(
      SERVICE_NAMES.CONFIG,
    ).value;
    if (state?.config) {
      return state.config.requestOptions;
    }
  }
  return undefined;
}

/** core の `llmsFromModelConfig` の形（テストで差し替え可能にする） */
export type InstantiateModel = (
  model: ModelConfig,
  globalRequestOptions?: ModelConfig["requestOptions"],
) => Promise<ILLM | undefined>;

const noopLlmLogger: ILLMLogger = {
  createInteractionLog: () => ({
    logItem: () => {},
  }),
};

async function instantiateViaCore(
  model: ModelConfig,
  globalRequestOptions?: ModelConfig["requestOptions"],
): Promise<ILLM | undefined> {
  const { llmsFromModelConfig } = await import("core/config/yaml/models.js");
  const llms = await llmsFromModelConfig({
    model,
    uniqueId: "cli-codebase",
    llmLogger: noopLlmLogger,
    // llmsFromModelConfig が config から読むのは requestOptions のマージのみ。
    // 全体の requestOptions (caBundlePath 等) を渡さないと、GUI では効く
    // 証明書設定が CLI の埋め込みだけ効かなくなる。
    config: { requestOptions: globalRequestOptions } as ContinueConfig,
  });
  // core/dist の .d.ts が ../../llm を解決できず error 型になるため境界で型付けする
  const llm: unknown = llms[0];
  return llm as ILLM | undefined;
}

// 同じ設定のモデルをツール呼び出しごとに作り直さないためのキャッシュ。
// キーは索引の同一性（embeddingId）に関わる項目で構成する。
const resolvedCache = new Map<string, Promise<EmbedModelResolution>>();

function cacheKey(
  models: readonly ModelConfig[],
  globalRequestOptions: ModelConfig["requestOptions"],
): string {
  const modelsKey = models
    .map((model) =>
      [
        model.provider,
        model.model,
        model.name,
        model.apiBase ?? "",
        (model.roles ?? []).join(","),
        JSON.stringify(model.requestOptions ?? null),
      ].join("|"),
    )
    .join(";");
  return `${modelsKey}#${JSON.stringify(globalRequestOptions ?? null)}`;
}

/** テスト用にキャッシュを空にする */
export function clearEmbedModelCache(): void {
  resolvedCache.clear();
}

async function resolveUncached(
  models: readonly ModelConfig[],
  instantiate: InstantiateModel,
  globalRequestOptions: ModelConfig["requestOptions"],
): Promise<EmbedModelResolution> {
  const embedConfig = findModelByRole(models, "embed");
  if (!embedConfig) {
    return { status: "unconfigured" };
  }
  if (embedConfig.provider === "transformers.js") {
    return { status: "unsupported-provider", provider: embedConfig.provider };
  }

  let embed: ILLM | undefined;
  try {
    embed = await instantiate(embedConfig, globalRequestOptions);
  } catch (error) {
    return {
      status: "instantiation-failed",
      message: error instanceof Error ? error.message : String(error),
    };
  }
  if (!embed) {
    return {
      status: "instantiation-failed",
      message: `プロバイダー "${embedConfig.provider}" の embed モデルを実体化できませんでした（対応プロバイダーは openai / llama.cpp / gemini / anthropic）`,
    };
  }

  // rerank は任意。設定があっても実体化に失敗したら、検索自体は
  // rerank なしで続行する（失敗を「結果なし」に化けさせないため記録だけ残す）。
  let rerank: ILLM | undefined;
  const rerankConfig = findModelByRole(models, "rerank");
  if (rerankConfig && rerankConfig.provider !== "transformers.js") {
    try {
      rerank = await instantiate(rerankConfig, globalRequestOptions);
    } catch (error) {
      logger.warn("rerank モデルの実体化に失敗したため rerank なしで続行", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return { status: "ok", embed, rerank };
}

/**
 * embed / rerank モデルを解決する。
 * `models` 未指定なら現在の CLI 設定から読む。
 */
export function resolveCliEmbedModels(
  models: readonly ModelConfig[] = getCliAssistantModels(),
  instantiate: InstantiateModel = instantiateViaCore,
  globalRequestOptions: ModelConfig["requestOptions"] = getCliAssistantRequestOptions(),
): Promise<EmbedModelResolution> {
  const key = cacheKey(models, globalRequestOptions);
  let cached = resolvedCache.get(key);
  if (!cached) {
    cached = resolveUncached(models, instantiate, globalRequestOptions);
    resolvedCache.set(key, cached);
  }
  return cached;
}
