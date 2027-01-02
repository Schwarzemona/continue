// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { AssistantUnrolled } from "@continuedev/config-yaml";

export type AssistantConfig = AssistantUnrolled;

/**
 * Class that wraps an assistant configuration with utility methods
 */
export class Assistant {
  /**
   * The assistant configuration object
   */
  config: AssistantConfig;

  /**
   * Create a new Assistant instance
   *
   * @param config - The raw assistant configuration
   */
  constructor(config: AssistantConfig) {
    this.config = config;
  }

  /**
   * Get a model from the assistant by name
   *
   * @param modelName - The name of the model to find
   * @returns The model configuration or the first model if no name is provided
   */
  getModel(modelName?: string): string {
    // Continue.from は API の config を検証なしに AssistantConfig へ
    // cast するため、実行時には config 自体が欠けている可能性がある。
    // 型の上では非 null だが nullish として扱い、防御を実際に効かせる
    // (従来は config?.models の直後の this.config.models で
    // TypeError になっていた)。
    const config = this.config as AssistantConfig | null | undefined;
    const models = config?.models;
    const firstModel = models?.[0];

    if (
      models === undefined ||
      firstModel === undefined ||
      firstModel === null
    ) {
      throw new Error("No models available in assistant configuration");
    }

    if (modelName === undefined || modelName === "") {
      return firstModel.model;
    }

    // Look for a model matching the provided name
    const model = models.find(
      (m) =>
        m !== null &&
        (m.model === modelName ||
          m.model.includes(modelName) ||
          m.model.endsWith(`/${modelName}`)),
    );

    if (model === undefined || model === null) {
      throw new Error(
        `Model ${modelName} not found in assistant configuration`,
      );
    }

    return model.model;
  }

  /**
   * Get the system message from the assistant rules
   *
   * @returns The concatenated rules as a single string
   */
  get systemMessage(): string {
    // getModel と同じく、cast 由来で config や rules の形が型と
    // 異なる可能性があるため、実行時の形で判定する。
    const config = this.config as AssistantConfig | null | undefined;
    const rules = config?.rules;
    if (!Array.isArray(rules)) {
      return "";
    }

    const parts: string[] = [];
    for (const rule of rules) {
      // null と空文字の rule は従来どおり除外する。
      if (rule === null || rule === "") {
        continue;
      }
      parts.push(typeof rule === "string" ? rule : rule.rule);
    }
    return parts.join("\n");
  }
}
