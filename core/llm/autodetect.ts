// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { ModelCapability, ModelDescription, TemplateType } from "../index.js";
import { NEXT_EDIT_MODELS } from "./constants.js";

import { chatmlTemplateMessages } from "./templates/chat.js";
import { gptEditPrompt } from "./templates/edit/gpt.js";

const PROVIDER_HANDLES_TEMPLATING: string[] = [
  "lmstudio",
  "lemonade",
  "openai",
  "nvidia",
  "ollama",
  "together",
  "novita",
  "msty",
  "anthropic",
  "bedrock",
  "cohere",
  "sagemaker",
  "mistral",
  "mimo",
  "sambanova",
  "vertexai",
  "watsonx",
  "nebius",
  "relace",
  "openrouter",
  "clawrouter",
  "deepseek",
  "xAI",
  "minimax",
  "groq",
  "gemini",
  "docker",
  "nous",
  "zAI",
  "tensorix",
  // OpenAI 互換 chat completions API は native messages で送信され、
  // チャットテンプレートはサーバー側が処理するためこれらは適用しない
  "cerebras",
  "cometapi",
  "deepinfra",
  "fireworks",
  "azure",
  "function-network",
  "inception",
  "kindo",
  "llamastack",
  "moonshot",
  "ncompass",
  "ovhcloud",
  "scaleway",
  "siliconflow",
  "text-gen-webui",
  "venice",
  "vllm",
  "voyage",
  // TODO add these, change to inverted logic so only the ones that need templating are hardcoded
  // Asksage.ts
  // BedrockImport.ts
  // Cloudflare.ts
  // CustomLLM.ts
  // Flowise.ts
  // HuggingFaceInferenceAPI.ts
  // HuggingFaceTEI.ts
  // HuggingFaceTGI.ts
  // LlamaCpp.ts
  // Llamafile.ts
  // Mock.ts
  // Replicate.ts
  // TARS.ts
  // Test.ts
  // TransformersJsEmbeddingsProvider.ts
  // etc
];

const PROVIDER_SUPPORTS_IMAGES: string[] = [
  "openai",
  "ollama",
  "lemonade",
  "cohere",
  "gemini",
  "msty",
  "anthropic",
  "bedrock",
  "sagemaker",
  "openrouter",
  "clawrouter",
  "venice",
  "sambanova",
  "vertexai",
  "azure",
  "scaleway",
  "nebius",
  "ovhcloud",
  "watsonx",
  "zAI",
  "tensorix",
];

const MODEL_SUPPORTS_IMAGES: RegExp[] = [
  /llava/,
  /gpt-4-turbo/,
  /gpt-4o/,
  /gpt-4o-mini/,
  /claude-3/,
  /gemini-ultra/,
  /gemini-1\.5-pro/,
  /gemini-1\.5-flash/,
  /sonnet/,
  /opus/,
  /haiku/,
  /pixtral/,
  /llama-?3\.2/,
  /llama-?4/, // might use something like /llama-?(?:[4-9](?:\.\d+)?|\d{2,}(?:\.\d+)?)/ for forward compat, if needed
  /\bgemma-?[34](?!n)/, // gemma3/gemma4 support vision, but gemma3n doesn't!
  /\b(pali|med)gemma/,
  /qwen(.*)vl/,
  /mistral-small/,
  /mistral-medium/,
];

function modelSupportsImages(
  provider: string,
  model: string,
  title: string | undefined,
  capabilities: ModelCapability | undefined,
): boolean {
  if (capabilities?.uploadImage !== undefined) {
    return capabilities.uploadImage;
  }
  if (!PROVIDER_SUPPORTS_IMAGES.includes(provider)) {
    return false;
  }

  const lowerModel = model.toLowerCase();
  const lowerTitle = title?.toLowerCase() ?? "";

  if (
    lowerModel.includes("vision") ||
    lowerTitle.includes("vision") ||
    MODEL_SUPPORTS_IMAGES.some(
      (modelrx) => modelrx.test(lowerModel) || modelrx.test(lowerTitle),
    )
  ) {
    return true;
  }

  return false;
}

function modelSupportsReasoning(
  model: ModelDescription | null | undefined,
): boolean {
  if (!model) {
    return false;
  }
  if (model.completionOptions?.reasoning !== undefined) {
    // Reasoning support is forced at the config level. Model might not necessarily support it though!
    return model.completionOptions.reasoning;
  }
  // Seems our current way of disabling reasoning is not working for grok code so results in useless lightbulb
  // if (model.model.includes("grok-code")) {
  //   return true;
  // }
  // do not turn reasoning on by default for claude 3 models
  if (
    model.model.includes("claude") &&
    !model.model.includes("-3-") &&
    !model.model.includes("-3.5-")
  ) {
    return true;
  }
  if (model.model.includes("command-a-reasoning")) {
    return true;
  }
  if (model.model.includes("deepseek-r")) {
    return true;
  }
  // o-series reasoning models
  if (/^o[134]/.test(model.model)) {
    return true;
  }
  if (model.model.includes("codex")) {
    return true;
  }
  if (model.model.includes("magistral")) {
    return true;
  }
  if (model.model.includes("grok-4")) {
    return true;
  }

  return false;
}

const PARALLEL_PROVIDERS: string[] = [
  "anthropic",
  "bedrock",
  "cohere",
  "sagemaker",
  "deepinfra",
  "gemini",
  "huggingface-inference-api",
  "huggingface-tgi",
  "mistral",
  "moonshot",
  "replicate",
  "together",
  "novita",
  "sambanova",
  "ovhcloud",
  "nebius",
  "vertexai",
  "function-network",
  "scaleway",
  "minimax",
  "tensorix",
];

function llmCanGenerateInParallel(provider: string, model: string): boolean {
  if (provider === "openai") {
    return model.includes("gpt");
  }

  return PARALLEL_PROVIDERS.includes(provider);
}

// テンプレート不要（またはプロバイダ側がテンプレートを処理する）モデル
const NO_TEMPLATE_MODEL_PATTERN =
  /^(?:o\d|.*(?:gpt|command|aya|chat-bison|pplx|gemini|grok|moonshot|kimi|mercury|glm))/;

function isProviderHandlesTemplatingOrNoTemplateTypeRequired(
  modelName: string,
): boolean {
  return NO_TEMPLATE_MODEL_PATTERN.test(modelName);
}

// NOTE: When updating this list,
// update core/nextEdit/templating/NextEditPromptEngine.ts as well.
const MODEL_SUPPORTS_NEXT_EDIT: string[] = [
  NEXT_EDIT_MODELS.MERCURY_CODER,
  NEXT_EDIT_MODELS.INSTINCT,
];

function modelSupportsNextEdit(
  capabilities: ModelCapability | undefined,
  model: string,
  title: string | undefined,
): boolean {
  if (capabilities?.nextEdit !== undefined) {
    return capabilities.nextEdit;
  }

  const lower = model.toLowerCase();
  if (
    MODEL_SUPPORTS_NEXT_EDIT.some(
      (modelName) => lower.includes(modelName) || title?.includes(modelName),
    )
  ) {
    return true;
  }

  return false;
}

function autodetectTemplateType(model: string): TemplateType | undefined {
  const lower = model.toLowerCase();

  // 利用側 (index.ts の renderPromptTemplate / countTokens.ts) が区別するのは
  // 「undefined = テンプレート不要」「"none" = 整形不要」「その他 = ChatML」の3クラスのみ
  if (isProviderHandlesTemplatingOrNoTemplateTypeRequired(lower)) {
    return undefined;
  }

  // Claude は Messages API、Nova は Converse API で送信され、Codestral と併せて整形不要
  if (/claude|nova|codestral/.test(lower)) {
    return "none";
  }

  // このフォークではチャットテンプレートを ChatML に統一しているため、残りは全て chatml
  return "chatml";
}

function autodetectTemplateFunction(
  _model: string,
  provider: string,
  explicitTemplate: TemplateType | undefined = undefined,
) {
  if (
    explicitTemplate === undefined &&
    PROVIDER_HANDLES_TEMPLATING.includes(provider)
  ) {
    return null;
  }

  // 設定で明示的に "none" が指定されている場合はテンプレートを適用しない
  if (explicitTemplate === "none") {
    return null;
  }

  // モデルによらずチャットテンプレートは ChatML に統一する
  return chatmlTemplateMessages;
}

function autodetectPromptTemplates() {
  // モデルによらず編集テンプレートは一律に統一する
  return { edit: gptEditPrompt };
}

export {
  autodetectPromptTemplates,
  autodetectTemplateFunction,
  autodetectTemplateType,
  llmCanGenerateInParallel,
  modelSupportsImages,
  modelSupportsNextEdit,
  modelSupportsReasoning,
};
