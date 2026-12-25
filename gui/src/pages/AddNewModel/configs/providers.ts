// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { HTMLInputTypeAttribute } from "react";
import { ModelProviderTags } from "../../../components/modelSelection/utils";
import { completionParamsInputs } from "./completionParamsInputs";
import type { ModelPackage } from "./models";
import { models } from "./models";

export interface InputDescriptor {
  inputType: HTMLInputTypeAttribute;
  key: string;
  label: string;
  placeholder?: string;
  defaultValue?: string | number;
  min?: number;
  max?: number;
  step?: number;
  options?: string[];
  required?: boolean;
  description?: string;
  [key: string]: unknown;
}

export interface ProviderInfo {
  title: string;
  icon?: string;
  provider: string;
  description: string;
  longDescription?: string;
  tags?: ModelProviderTags[];
  packages: ModelPackage[];
  popularPackages?: ModelPackage[];
  params?: Record<string, unknown>;
  collectInputFor?: InputDescriptor[];
  refPage?: string;
  apiKeyUrl?: string;
  downloadUrl?: string;
}

const completionParamsInputsConfigs = Object.values(completionParamsInputs);

export const apiBaseInput: InputDescriptor = {
  inputType: "text",
  key: "apiBase",
  label: "API Base",
  placeholder: "例: http://127.0.0.1:8080/v1/",
  required: false,
};

// openai は UI の既定プロバイダとして常に必要。型で必須化し、呼び出し側の
// 非 null アサーションを不要にする。
export const providers: Partial<Record<string, ProviderInfo>> & {
  openai: ProviderInfo;
} = {
  openai: {
    title: "OpenAI",
    provider: "openai",
    description: "gpt-5.4、gpt-5など、任意のOpenAIモデルを使用できます",
    longDescription:
      "gpt-5.4、gpt-5など、任意のOpenAIモデルを使用できます。APIキーの取得には[こちら](https://openai.com/product#made-for-developers)をご覧ください。",
    icon: "openai.png",
    tags: [ModelProviderTags.RequiresApiKey],
    packages: [
      models.gpt5_4Pro,
      models.gpt5_4,
      models.gpt5_4Mini,
      models.gpt5_2,
      models.gpt5_1,
      models.gpt5,
      models.gpt5Mini,
      models.gpt5Codex,
      models.gpt41,
      models.gpt41Mini,
      models.codexMini,
      models.o3,
      models.o4Mini,
      models.gpt4o,
      models.gpt4omini,
      models.gpt4turbo,
      models.gpt35turbo,
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "OpenAI",
        },
      },
    ],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "OpenAIのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    apiKeyUrl: "https://platform.openai.com/account/api-keys",
  },
  anthropic: {
    title: "Anthropic",
    provider: "anthropic",
    refPage: "anthropicllm",
    description:
      "Anthropicは大きなコンテキスト長と高いリコールを備えた最先端モデルを開発しています",
    icon: "anthropic.png",
    tags: [ModelProviderTags.RequiresApiKey],
    longDescription:
      "Anthropicモデルを使い始めるには、まず[こちら](https://claude.ai/login)でオープンベータに登録してAPIキーを取得してください。",
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "AnthropicのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
      {
        ...completionParamsInputs.contextLength,
        defaultValue: 100000,
      },
    ],
    packages: [
      models.claude46Opus,
      models.claude46Sonnet,
      models.claude4_5Opus,
      models.claude45Sonnet,
      models.claude45Haiku,
      models.claude41Opus,
      models.claude4Sonnet,
    ],
    apiKeyUrl: "https://console.anthropic.com/account/keys",
  },
  gemini: {
    title: "Google Gemini",
    provider: "gemini",
    refPage: "geminiapi",
    description: "GoogleのAPIから、同社最先端のGeminiモデルをお試しください。",
    longDescription: `Google Gemini APIを始めるには、[こちら](https://ai.google.dev/tutorials/workspace_auth_quickstart)でAPIキーを取得して下にお貼りください。`,
    icon: "gemini.png",
    tags: [ModelProviderTags.RequiresApiKey],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "GeminiのAPIキーを入力",
        required: true,
      },
    ],
    packages: [
      models.gemini31ProPreview,
      models.gemini3FlashPreview,
      models.gemini31FlashLitePreview,
      models.gemini25Pro,
      models.gemini25Flash,
      models.gemini25FlashLite,
    ],
    apiKeyUrl: "https://aistudio.google.com/app/apikey",
  },
  "llama.cpp": {
    title: "llama.cpp",
    provider: "llama.cpp",
    description:
      "llama-server の OpenAI 互換サーバーで GGUF モデルをローカル実行します",
    longDescription: `llama.cpp を使い始めるには、[llama.cpp リポジトリ](https://github.com/ggml-org/llama.cpp)からビルドした llama-server を次のコマンドで起動します:\n\n\`\`\`shell\nllama-server -m model.gguf --port 8080\n\`\`\`\n\nAPI Base はデフォルト値のまま（http://127.0.0.1:8080/v1/）で「接続」できます。`,
    icon: "llamacpp.png",
    tags: [ModelProviderTags.Local, ModelProviderTags.OpenSource],
    params: {
      apiBase: "http://127.0.0.1:8080/v1/",
    },
    collectInputFor: [apiBaseInput, ...completionParamsInputsConfigs],
    packages: [
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "llama.cpp",
        },
      },
    ],
    downloadUrl: "https://github.com/ggml-org/llama.cpp",
  },
};
