// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { isRecord } from "core/context/unknownValue.js";
import { parseDocument } from "yaml";

export interface ModelConfig {
  name: string;
  provider: string;
  model: string;
  apiKey?: string;
  apiBase?: string;
  roles?: string[];
  defaultCompletionOptions?: {
    contextLength: number;
    maxTokens: number;
  };
  capabilities?: string[];
}

export interface ConfigStructure {
  name: string;
  version: string;
  schema: string;
  models: ModelConfig[];
}

// These model definitions are inlined copies of the corresponding Continue Hub
// blocks (e.g. anthropic/claude-sonnet-4-6) that onboarding previously resolved
// via `uses:` slugs. Since Hub/slug resolution has been removed, we reproduce
// the exact block contents here, with `apiKey` substituted for the block's
// `${{ inputs.*_API_KEY }}` placeholder. Keep these in sync with the explicit
// Anthropic models in core/config/onboarding.ts.
function getAnthropicModels(apiKey: string): ModelConfig[] {
  return [
    {
      name: "Claude Sonnet 4.6",
      provider: "anthropic",
      model: "claude-sonnet-4-6",
      apiKey,
      roles: ["chat", "edit", "apply"],
      defaultCompletionOptions: { contextLength: 200000, maxTokens: 64000 },
      capabilities: ["tool_use", "image_input"],
    },
    {
      name: "Claude Opus 4.6",
      provider: "anthropic",
      model: "claude-opus-4-6",
      apiKey,
      roles: ["chat", "edit", "apply"],
      defaultCompletionOptions: { contextLength: 200000, maxTokens: 64000 },
      capabilities: ["tool_use", "image_input"],
    },
  ];
}

function isManagedAnthropicModel(model: unknown): boolean {
  if (!isRecord(model)) {
    return false;
  }
  // Drop legacy slug-based blocks (e.g. `uses: anthropic/claude-sonnet-4-6`)...
  if (typeof model.uses === "string" && model.uses.startsWith("anthropic/")) {
    return true;
  }
  // ...as well as the explicit Anthropic models we manage here.
  return (
    model.provider === "anthropic" &&
    (model.model === "claude-sonnet-4-6" || model.model === "claude-opus-4-6")
  );
}

/**
 * Returns true if the YAML config declares at least one chat-capable model
 * (roles omitted counts as chat-capable, matching ModelService semantics).
 */
export function hasChatModel(yamlContent: string): boolean {
  try {
    const config: unknown = parseDocument(yamlContent).toJS();
    if (!isRecord(config) || !Array.isArray(config.models)) {
      return false;
    }
    return config.models.some((m: unknown) => {
      if (!isRecord(m) || typeof m.model !== "string" || m.model === "") {
        return false;
      }
      const roles: unknown = m.roles;
      // roles の falsy 値（省略含む）は chat 可能とみなす従来判定を保つ。
      // 文字列 roles の部分一致も従来どおり認める。
      return (
        roles === undefined ||
        roles === null ||
        roles === false ||
        roles === 0 ||
        roles === "" ||
        (typeof roles === "number" && Number.isNaN(roles)) ||
        (typeof roles === "string" && roles.includes("chat")) ||
        (Array.isArray(roles) && roles.includes("chat"))
      );
    });
  } catch {
    return false;
  }
}

/**
 * Adds (or replaces a model with the same name) an arbitrary model block in a
 * YAML config string, creating the config skeleton when none exists.
 */
export function setCustomModelInYaml(
  yamlContent: string,
  model: ModelConfig,
): string {
  const createSkeleton = () => {
    const doc = parseDocument("");
    doc.set("name", "Main Config");
    doc.set("version", "1.0.0");
    doc.set("schema", "v1");
    doc.set("models", [model]);
    return doc.toString();
  };

  try {
    const doc = parseDocument(yamlContent);
    if (!doc.contents) {
      return createSkeleton();
    }
    const config: unknown = doc.toJS();
    const models: unknown[] =
      isRecord(config) && Array.isArray(config.models) ? config.models : [];
    doc.set("models", [
      ...models.filter((m: unknown) => !(isRecord(m) && m.name === model.name)),
      model,
    ]);
    return doc.toString();
  } catch {
    return createSkeleton();
  }
}

/**
 * Updates or adds explicit Anthropic Claude model configurations in a YAML
 * string while preserving comments and formatting. This is a pure function that
 * takes a YAML string and returns a modified YAML string.
 *
 * @param yamlContent - The original YAML content as a string (can be empty)
 * @param apiKey - The Anthropic API key to set
 * @returns The updated YAML content as a string with comments preserved
 */
export function updateAnthropicModelInYaml(
  yamlContent: string,
  apiKey: string,
): string {
  const newModels = getAnthropicModels(apiKey);

  const createDefaultConfig = (): string => {
    const defaultConfig: ConfigStructure = {
      name: "Main Config",
      version: "1.0.0",
      schema: "v1",
      models: newModels,
    };

    const doc = parseDocument("");
    for (const [key, value] of Object.entries(defaultConfig)) {
      doc.set(key, value);
    }
    return doc.toString();
  };

  try {
    const doc = parseDocument(yamlContent);

    // If document is empty or has no content, create a new config
    const contents: unknown = doc.contents;
    if (contents === undefined || contents === null) {
      return createDefaultConfig();
    }

    // Convert to JS, filter models, and recreate.
    // ルートがマップでない YAML は設定として扱えないため既定設定を作る
    // （従来は代入例外経由で同じ既定設定へ落ちていた）。
    const config: unknown = doc.toJS();
    if (!isRecord(config)) {
      return createDefaultConfig();
    }

    const existingModels: unknown[] = Array.isArray(config.models)
      ? config.models
      : [];

    // Filter out existing Anthropic models (legacy slug blocks + managed models)
    const models = existingModels.filter(
      (model: unknown) => !isManagedAnthropicModel(model),
    );

    // Add the new explicit Anthropic models
    models.push(...newModels);

    // Update the models array while preserving comments and structure
    doc.set("models", models);

    return doc.toString();
  } catch {
    // If parsing fails completely, create a new config
    return createDefaultConfig();
  }
}
