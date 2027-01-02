// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ConfigYaml } from "./schemas/index.js";
import { configYamlSchema } from "./schemas/index.js";

export interface ConfigValidationError {
  fatal: boolean;
  message: string;
  uri?: string;
}

export interface ConfigResult<T> {
  config: T | undefined;
  errors: ConfigValidationError[] | undefined;
  configLoadInterrupted: boolean;
  /** Optional display name from config.yaml `name` field */
  configName?: string;
}

function containsUnicode(str: string): boolean {
  // ASCII 範囲外（制御文字を含む）を検出するのが目的のため \x00 を含む
  // eslint-disable-next-line no-control-regex
  return /[^\x00-\x7F]/.test(str);
}

export function validateConfigYaml(
  config: ConfigYaml,
): ConfigValidationError[] {
  const errors: ConfigValidationError[] = [];

  try {
    configYamlSchema.parse(config);
  } catch (e) {
    return [
      {
        fatal: true,
        message: e instanceof Error ? e.message : String(e),
      },
    ];
  }

  config.models?.forEach((model) => {
    if ("uses" in model) {
      return;
    }

    // request headers to the llm api should not contain unicode characters
    if (
      model.apiKey !== undefined &&
      model.apiKey !== "" &&
      containsUnicode(model.apiKey)
    ) {
      errors.push({
        fatal: true,
        message: `Model "${model.name}" has an API key containing unicode characters. API keys should only contain ASCII characters.`,
      });
    }

    if (model.requestOptions?.headers) {
      for (const [key, value] of Object.entries(model.requestOptions.headers)) {
        if (containsUnicode(key) || containsUnicode(value)) {
          errors.push({
            fatal: true,
            message: `Model "${model.name}" has a request header "${key}" containing unicode characters. Request headers should only contain ASCII characters.`,
          });
        }
      }
    }
    // Max tokens not too close to context length
    const effectiveContextLength =
      model.contextLength ?? model.defaultCompletionOptions?.contextLength;
    const effectiveMaxTokens = model.defaultCompletionOptions?.maxTokens;
    if (
      effectiveContextLength !== undefined &&
      effectiveContextLength !== 0 &&
      !Number.isNaN(effectiveContextLength) &&
      effectiveMaxTokens !== undefined &&
      effectiveMaxTokens !== 0 &&
      !Number.isNaN(effectiveMaxTokens)
    ) {
      const difference = effectiveContextLength - effectiveMaxTokens;

      if (difference < 1000) {
        errors.push({
          fatal: false,
          message: `Model "${model.name}" has a contextLength of ${effectiveContextLength} and a maxTokens of ${effectiveMaxTokens}. This leaves only ${difference} tokens for input context and will likely result in your inputs being truncated.`,
        });
      }
    }

    if (model.roles?.includes("autocomplete") === true) {
      const modelName = model.model.toLocaleLowerCase();
      const nonAutocompleteModels = [
        // "gpt",
        // "claude",
        "mistral",
        "instruct",
      ];

      if (
        nonAutocompleteModels.some((m) => modelName.includes(m)) &&
        !modelName.includes("deepseek") &&
        !modelName.includes("codestral") &&
        !modelName.toLowerCase().includes("coder")
      ) {
        errors.push({
          fatal: false,
          message: `${model.model} is not trained for tab-autocomplete, and will result in low-quality suggestions. See the docs to learn more about why: https://docs.continue.dev/features/tab-autocomplete#i-want-better-completions-should-i-use-gpt-4`,
        });
      }
    }
  });

  return errors;
}
