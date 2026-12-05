// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { HTMLInputTypeAttribute } from "react";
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
  [key: string]: any;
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
  params?: any;
  collectInputFor?: InputDescriptor[];
  refPage?: string;
  apiKeyUrl?: string;
  downloadUrl?: string;
}

const completionParamsInputsConfigs = Object.values(completionParamsInputs);

const openSourceModels = Object.values(models).filter(
  ({ isOpenSource }) => isOpenSource,
);

export const ollamaStaticModels = Object.values(models).filter(
  ({ providerOptions }) => providerOptions?.includes("ollama"),
);

export const apiBaseInput: InputDescriptor = {
  inputType: "text",
  key: "apiBase",
  label: "API Base",
  placeholder: "例: http://localhost:8080",
  required: false,
};

export const providers: Partial<Record<string, ProviderInfo>> = {
  cometapi: {
    title: "CometAPI",
    provider: "cometapi",
    description: "500以上のAIモデルAPIを利用できるオールインワンAPI",
    longDescription:
      "主要なAIモデルへの統合アクセスを提供しています。詳細は[こちら](https://www.cometapi.com/?utm_source=continue&utm_medium=integration&utm_campaign=cometapi_integration&utm_content=continue_plugin)をご覧ください。",
    icon: "cometapi.png",
    tags: [ModelProviderTags.RequiresApiKey],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "CometAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      // GPT, OpenAI family
      models.cometapiGpt5ChatLatest,
      models.cometapiGpt5Mini,
      models.cometapiGpt5,
      models.cometapiChatgpt4oLatest,
      models.cometapiGpt41,
      models.cometapiO4Mini,
      models.cometapiO3Pro,
      // Anthropic Claude family
      models.cometapiClaude45Sonnet,
      models.cometapiClaude45Haiku,
      models.cometapiClaudeOpus41,
      models.cometapiClaudeOpus41Thinking,
      models.cometapiClaudeSonnet4,
      models.cometapiClaudeSonnet4Thinking,
      models.cometapiClaude37SonnetLatest,
      // Google Gemini family
      models.cometapiGemini25Pro,
      models.cometapiGemini25Flash,
      models.cometapiGemini25FlashLite,
      // xAI Grok family
      models.cometapiGrok40709,
      models.cometapiGrok3,
      models.cometapiGrok3Mini,
      // Deepseek family
      models.cometapiDeepseekV31,
      models.cometapiDeepseekR10528,
      models.cometapiDeepseekChat,
      models.cometapiDeepseekReasoner,
      // Qwen family
      models.cometapiQwen330BA3B,
      models.cometapiQwen3CoderPlus,
      //TODO: Need to wait for the improvement after the upgrade of the cometapi model list interface
      // {
      //   ...models.AUTODETECT,
      //   params: { ...models.AUTODETECT.params, title: "CometAPI" },
      // },
    ],
    apiKeyUrl: "https://api.cometapi.com/console/token",
  },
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
  openrouter: {
    title: "OpenRouter",
    provider: "openrouter",
    description:
      "OpenRouterはオープンソースモデルから独自モデルまで、あらゆるLLMへのアクセスを提供しています。",
    longDescription: `OpenRouterを始めるには、[openrouter.ai](https://openrouter.ai/)でアカウント登録し、ダッシュボードでAPIキーを取得してください。`,
    icon: "openrouter.png",
    tags: [ModelProviderTags.RequiresApiKey],
    refPage: "openrouter",
    apiKeyUrl: "https://openrouter.ai/settings/keys",
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "OpenRouterのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      {
        title: "モデルを読み込み中...",
        description: "OpenRouterから利用可能なモデルを取得しています",
        params: { model: "placeholder" },
        isOpenSource: false,
      },
    ],
  },

  moonshot: {
    title: "Moonshot",
    provider: "moonshot",
    description: "Moonshot APIを使ってLLMを利用できます",
    longDescription: `APIキーの取得方法については[ドキュメント](https://docs.continue.dev/reference/Model%20Providers/moonshot)をご用意しています。`,
    icon: "moonshot.png",
    tags: [ModelProviderTags.RequiresApiKey],
    refPage: "moonshot",
    apiKeyUrl: "https://docs.moonshot.cn/docs/getting-started",
    packages: [models.kimiK2, models.kimiK25, models.moonshotChat],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "MoonshotのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
  },
  zAI: {
    title: "Z.ai",
    provider: "zAI",
    description: "Z.aiのGLMモデルをチャットやコーディングタスクに使用できます",
    longDescription:
      "Z.ai(旧Zhipu AI)はGLMシリーズの大規模言語モデルを提供しています。APIキーは[Z.aiプラットフォーム](https://z.ai/manage-apikey/apikey-list)で取得してください。",
    icon: "zai.svg",
    tags: [ModelProviderTags.RequiresApiKey],
    packages: [models.glm5, models.glm47, models.glm45],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "Z.aiのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    apiKeyUrl: "https://z.ai/manage-apikey/apikey-list",
  },
  "function-network": {
    title: "Function Network",
    provider: "function-network",
    refPage: "function-network",
    description:
      "Function Networkでオープンソースモデルを実行できます。プライベートで手頃な、ユーザー所有のAI",
    icon: "function-network.png",
    longDescription: `Function Networkは、オープンソースモデルを実行できるプライベートで手頃なユーザー所有のAIプラットフォームです。当社の分散推論ネットワークにより、拡張性無限の最先端の生成AIモデルを体験できます。`,
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "Function NetworkのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [models.llama31Chat, models.deepseek],
    apiKeyUrl: "https://function.network/join-waitlist",
  },
  ovhcloud: {
    title: "OVHcloud",
    provider: "ovhcloud",
    refPage: "ovhcloud",
    description:
      "OVHcloud AI Endpointsは、厳選されたモデル(Llama、Mistral、Qwen、Deepseekなど)へのアクセスを提供するサーバーレス推論APIです。セキュリティとデータプライバシーを重視して設計され、GDPRに準拠しています。",
    longDescription: `始めるには、OVHcloudの[AI Endpointsウェブサイト](https://endpoints.ai.cloud.ovh.net/)でAPIキーを作成してください。価格を含む詳細はOVHcloudの[AI Endpoints製品ページ](https://www.ovhcloud.com/en/public-cloud/ai-endpoints/)をご覧ください。`,
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "AI EndpointsのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    icon: "ovhcloud.png",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    packages: [
      models.llama318bChat,
      models.llama3170bChat,
      models.llama3370bChat,
      models.codestralMamba,
      models.mistralOs,
      models.mistralNemo,
      models.Qwen25Coder32b,
      models.Qwen3Coder30BA3B,
      models.Qwen25VL72B,
      models.qwen332B,
      models.MistralSmall32,
      models.gptOss20B,
      models.gptOss120B,
      models.deepseekR1DistillLlama70B,
    ],
    apiKeyUrl: "https://endpoints.ai.cloud.ovh.net/",
  },
  scaleway: {
    title: "Scaleway",
    provider: "scaleway",
    refPage: "scaleway",
    description:
      "Scaleway Generative APIsを使って主要なオープンモデルを即座に利用できます",
    longDescription: `ヨーロッパのデータセンターでホスティングされており、低レイテンシ・完全なデータプライバシー・EU AI法への準拠を必要とする開発者に最適です。[Scalewayのコンソール](https://console.scaleway.com/generative-api/models)でAPIキーを生成できます。始め方:\n1. [こちら](https://console.scaleway.com/iam/api-keys/)でAPIキーを作成\n2. 下に貼り付け\n3. モデルのプリセットを選択`,
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "ScalewayのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    icon: "scaleway.png",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    packages: [
      models.llama318bChat,
      models.llama3170bChat,
      models.mistralNemo,
      models.Qwen25Coder32b,
    ],
    apiKeyUrl: "https://console.scaleway.com/iam/api-keys",
  },
  azure: {
    title: "Azure OpenAI",
    provider: "azure",
    description:
      "Azure OpenAI Serviceは、さまざまなユースケースに対して具体的なニーズにきめ細かく適応できる、業界屈指のコーディング・言語AIモデルを提供しています。",
    longDescription: `APIキーの取得方法については[ドキュメント](https://docs.continue.dev/reference/Model%20Providers/azure)をご用意しています。

以下の\`GPT-4o\`モデルを選択してこのプロバイダーの設定を完了してください。ただし、Azureデプロイメント作成時に実際に選択する必要のあるモデルには影響しない点にご注意ください。`,
    icon: "azure.png",
    tags: [ModelProviderTags.RequiresApiKey],
    refPage: "azure",
    apiKeyUrl:
      "https://azure.microsoft.com/en-us/products/ai-services/openai-service",
    packages: [models.gpt4o],
    params: {
      apiKey: "",
      deployment: "",
      apiBase: "",
      apiVersion: "",
      apiType: "azure",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "Azure OpenAIのAPIキーを入力",
        required: true,
      },
      {
        inputType: "text",
        key: "deployment",
        label: "デプロイメント",
        placeholder: "デプロイメント名を入力",
        required: true,
      },
      { ...apiBaseInput, required: true },
      {
        inputType: "text",
        key: "apiVersion",
        label: "APIバージョン",
        placeholder: "APIバージョンを入力",
        required: false,
        defaultValue: "2023-07-01-preview",
      },
      ...completionParamsInputsConfigs,
    ],
  },
  mistral: {
    title: "Mistral",
    provider: "mistral",
    description:
      "Mistral APIはCodestral、Mistral 8x22B、Mistral Largeなどへのシームレスなアクセスを提供します。",
    icon: "mistral.png",
    longDescription: `Mistral APIにアクセスするには、Codestralの場合は[こちら](https://console.mistral.ai/codestral)、その他のモデルの場合は[Mistralプラットフォーム](https://docs.mistral.ai/)でAPIキーを取得してください。`,
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "MistralのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      models.devstralMedium,
      models.devstralSmall,
      models.magistralMedium,
      models.ministral8b,
      models.codestral,
      models.codestralMamba,
      models.mistralLarge,
      models.mistralSmall,
      models.mistral8x22b,
      models.mistral8x7b,
      models.mistral7b,
    ],
    apiKeyUrl: "https://console.mistral.ai/codestral",
  },
  mimo: {
    title: "Xiaomi Mimo",
    provider: "mimo",
    description: "XiaomiのMimoモデルで、高速かつ効率的なAI応答を利用できます",
    longDescription:
      "Xiaomi Mimoは同社の言語モデルへのOpenAI互換APIアクセスを提供しています。APIキーは[Xiaomi Mimoプラットフォーム](https://platform.xiaomimimo.com/)で取得してください。",
    icon: "mimo.png",
    tags: [ModelProviderTags.RequiresApiKey],
    packages: [models.mimoV2Flash],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "Xiaomi MimoのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    apiKeyUrl: "https://platform.xiaomimimo.com/",
  },
  ollama: {
    title: "Ollama",
    provider: "ollama",
    description: "Mac・Linux・Windowsでローカルモデルを始める最速の方法の一つ",
    longDescription:
      'Ollamaを始めるには、次の手順に従ってください:\n1. [ollama.ai](https://ollama.ai/download)からダウンロードしてアプリケーションを開く\n2. ターミナルを開き `ollama run <MODEL_NAME>` を実行します。モデル名の例は `codellama:7b-instruct` や `llama2:7b-text` です。完全なリストは[こちら](https://ollama.ai/library)でご覧いただけます。\n3. 手順2で使用したモデル名が config.json と同じものであることを確認してください(例: `model="codellama:7b-instruct"`)\n4. モデルのダウンロードが完了したら、Continueを通じて質問を開始できます',
    icon: "ollama.png",
    tags: [ModelProviderTags.Local, ModelProviderTags.OpenSource],
    packages: [
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "Ollama",
        },
      },
      ...ollamaStaticModels,
    ],
    collectInputFor: [
      ...completionParamsInputsConfigs,
      { ...apiBaseInput, defaultValue: "http://localhost:11434" },
    ],
    downloadUrl: "https://ollama.ai/download",
  },
  cohere: {
    title: "Cohere",
    provider: "cohere",
    refPage: "cohere",
    description:
      "企業向けの生成AI、検索・発見、高度なレトリーバルに最適化されています。",
    icon: "cohere.png",
    tags: [ModelProviderTags.RequiresApiKey],
    longDescription:
      "Cohereを使用するには、[Cohereダッシュボード](https://dashboard.cohere.com/api-keys)にアクセスしてAPIキーを作成してください。",
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "CohereのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      models.commandA032025,
      models.commandR7BArabic022025,
      models.commandR7B122024,
      models.commandRPlus082024,
      models.commandR082024,
      models.commandRPlus042024,
      models.commandR032024,
      models.c4aiAyaVision32B,
      models.c4aiAyaVision8B,
      models.c4aiAyaExpanse32B,
      models.c4aiAyaExpanse8B,
    ],
    apiKeyUrl: "https://docs.cohere.com/v2/docs/rate-limits",
  },
  groq: {
    title: "Groq",
    provider: "groq",
    icon: "groq.png",
    description:
      "Groqは『LPUs』を用いてオープンソースモデルを驚異的な速度で提供する、圧巻の速さを誇るLLMプロバイダーです。",
    longDescription:
      "Groqを始めるには、公式サイト[こちら](https://wow.groq.com/)でAPIキーを取得してください。",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "GroqのAPIキーを入力",
        required: true,
      },
    ],
    packages: [
      models.llama3170bChat,
      models.llama318bChat,
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "Groq",
        },
      },
    ],
    apiKeyUrl: "https://console.groq.com/keys",
  },
  minimax: {
    title: "MiniMax",
    provider: "minimax",
    description:
      "MiniMaxは200K以上のコンテキストウィンドウを持つ高性能モデルを手頃な価格で提供しています。",
    longDescription:
      "MiniMaxを始めるには、[MiniMaxプラットフォーム](https://platform.minimax.io)でAPIキーを取得してください。",
    tags: [ModelProviderTags.RequiresApiKey],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "MiniMaxのAPIキーを入力",
        required: true,
      },
    ],
    packages: [
      models.minimaxM27,
      models.minimaxM27Highspeed,
      models.minimaxM25,
      models.minimaxM25Highspeed,
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "MiniMax",
        },
      },
    ],
    apiKeyUrl: "https://platform.minimax.io",
  },
  inception: {
    title: "Inception Labs",
    provider: "inception",
    icon: "inception.png",
    description:
      "Inception Labsは、128kコンテキストとツール呼び出しに対応した高速拡散モデルMercury 2を提供しています。",
    longDescription:
      "Inception Labsを始めるには、[Inception Labsプラットフォーム](https://platform.inceptionlabs.ai/)でAPIキーを取得してください。Mercury 2はOpenAI互換で、チャット、ツール呼び出し、構造化出力に対応しています。",
    tags: [ModelProviderTags.RequiresApiKey],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "Inception LabsのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [models.mercury2],
    apiKeyUrl: "https://platform.inceptionlabs.ai/",
  },
  deepseek: {
    title: "DeepSeek",
    provider: "deepseek",
    icon: "deepseek.png",
    description:
      "DeepSeekは、DeepSeek Coder v2などの素晴らしいオープンソースモデルの推論を低価格で提供しています。",
    longDescription:
      "DeepSeekを始めるには、公式サイト[こちら](https://platform.deepseek.com/api_keys)でAPIキーを取得してください。",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "DeepSeekのAPIキーを入力",
        required: true,
      },
    ],
    packages: [
      models.deepseekCoderApi,
      models.deepseekChatApi,
      models.deepseekReasonerApi,
    ],
    apiKeyUrl: "https://platform.deepseek.com/api_keys",
  },
  together: {
    title: "TogetherAI",
    provider: "together",
    refPage: "together",
    description:
      "TogetherAI APIでオープンソースモデルを驚くほど高速にストリーミング",
    icon: "together.png",
    longDescription: `Togetherはオープンソース言語モデルを非常に高速にストリーミングするホスティングサービスです。始めるには:\n1. [こちら](https://together.ai)でAPIキーを取得\n2. 下に貼り付け\n3. モデルのプリセットを選択`,
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "TogetherAIのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      models.llama31Chat,
      models.codeLlamaInstruct,
      models.mistralOs,
    ].map((p) => {
      p.params.contextLength = 4096;
      return p;
    }),
    apiKeyUrl: "https://api.together.xyz/settings/api-keys",
  },
  ncompass: {
    title: "nCompass",
    provider: "ncompass",
    refPage: "ncompass",
    description:
      "nCompass APIでオープンソースモデルを驚くほど高速にストリーミング",
    icon: "ncompass.png",
    longDescription: `nCompassはオープンソース言語モデル向けの極めて高速な推論エンジンです。始めるには、[コンソール](https://app.ncompass.tech/api-settings)でAPIキーを取得してください。`,
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "nCompassのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      models.llama318bChat,
      models.llama3370bChat,
      models.Qwen25Coder32b,
    ].map((p) => {
      p.params.contextLength = 4096;
      return p;
    }),
    apiKeyUrl: "https://app.ncompass.tech/api-settings",
  },
  novita: {
    title: "NovitaAI",
    provider: "novita",
    refPage: "novita",
    description:
      "Novita AI APIでオープンソースモデルを驚くほど高速にストリーミング",
    icon: "novita.png",
    longDescription: `[Novita AI](https://novita.ai?utm_source=github_continuedev&utm_medium=github_readme&utm_campaign=github_link)は、スケーラブルな[LLM API](https://novita.ai/docs/model-api/reference/introduction.html)を備えた手頃で信頼性の高いシンプルな推論プラットフォームを提供し、開発者がAIアプリケーションを構築できるよう支援します。始めるには:\n1. [こちら](https://novita.ai/settings/key-management?utm_source=github_continuedev&utm_medium=github_readme&utm_campaign=github_link)でAPIキーを取得\n2. 下に貼り付け\n3. モデルのプリセットを選択`,
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "Novita AIのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      models.llama318BChat,
      models.mistralChat,
      models.deepseekR1Chat,
      models.deepseekV3Chat,
    ].map((p) => {
      p.params.contextLength = 4096;
      return p;
    }),
    apiKeyUrl:
      "https://novita.ai/settings/key-management?utm_source=github_continuedev&utm_medium=github_readme&utm_campaign=github_link",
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
  xAI: {
    title: "xAI",
    provider: "xAI",
    icon: "xAI.png",
    description:
      "xAIは人間の科学的発見を加速する人工知能の構築に取り組んでいる企業です",
    longDescription:
      "xAIを始めるには、[コンソール](https://console.x.ai/)でAPIキーを取得してください。",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "xAIのAPIキーを入力",
        required: true,
      },
    ],
    packages: [
      models.grokCodeFast1,
      models.grok4Fast,
      models.grok4FastReasoning,
      models.grok4FastNonReasoning,
      models.grok41Fast,
      models.grok41FastReasoning,
      models.grok41FastNonReasoning,
      models.grok4,
      models.grok3,
      models.grok3Fast,
      models.grok3Mini,
    ],
    apiKeyUrl: "https://console.x.ai/",
  },
  lemonade: {
    title: "Lemonade",
    provider: "lemonade",
    description: "AMDハードウェア最適化による高性能ローカルLLM推論",
    longDescription:
      "LemonadeはAMD NPU・GPU・CPUアクセラレーションに対応した最適化済みのローカルLLM推論を提供します。インストールとセットアップの手順は[lemonade-server.ai](https://lemonade-server.ai/)をご覧ください。Lemonadeサーバーを起動すると、ローカルモデルでContinueを使い始めることができます。",
    icon: "lemonade.png",
    tags: [ModelProviderTags.Local, ModelProviderTags.OpenSource],
    params: {
      apiBase: "http://localhost:8000/api/v1/",
    },
    packages: [
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "Lemonade",
        },
      },
      ...openSourceModels,
    ],
    collectInputFor: [
      ...completionParamsInputsConfigs,
      {
        ...apiBaseInput,
        defaultValue: "http://localhost:8000/api/v1/",
        required: true,
      },
    ],
    downloadUrl: "http://lemonade-server.ai",
  },
  lmstudio: {
    title: "LM Studio",
    provider: "lmstudio",
    description: "Mac・Windowsでローカルモデルを始める最速の方法の一つ",
    longDescription:
      "LMStudioはLLMの探索・設定・サービングのための、プロフェッショナルで洗練されたGUIを提供します。MacとWindowsの両方で利用できます。始めるには:\n1. [lmstudio.ai](https://lmstudio.ai/)からダウンロードしてアプリケーションを開く\n2. LMStudioのホーム画面で望みのモデルを検索してダウンロードする。\n3. 左バーの '<->' アイコンをクリックしてLocal Inference Serverを開き、'Start Server' を押す。\n4. モデルの読み込みとサーバーの起動が完了したら、Continueを使い始めることができます。",
    icon: "lmstudio.png",
    tags: [ModelProviderTags.Local, ModelProviderTags.OpenSource],
    params: {
      apiBase: "http://localhost:1234/v1/",
    },
    packages: [
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "LM Studio",
        },
      },
      ...openSourceModels,
    ],
    collectInputFor: [...completionParamsInputsConfigs],
    downloadUrl: "https://lmstudio.ai/",
  },
  llamafile: {
    title: "llamafile",
    provider: "llamafile",
    icon: "llamafile.png",
    description:
      "llamafileはオープンソースLLMを実行するための自己完結型バイナリです",
    longDescription: `llamafileを使い始めるには、[GitHubリポジトリ](https://github.com/Mozilla-Ocho/llamafile?tab=readme-ov-file#quickstart)でバイナリを見つけてダウンロードしてください。そして次のコマンドで実行します:\n\n\`\`\`shell\nchmod +x ./llamafile\n./llamafile\n\`\`\``,
    tags: [ModelProviderTags.Local, ModelProviderTags.OpenSource],
    packages: openSourceModels,
    collectInputFor: [...completionParamsInputsConfigs],
    downloadUrl:
      "https://github.com/Mozilla-Ocho/llamafile?tab=readme-ov-file#quickstart",
  },
  replicate: {
    title: "Replicate",
    provider: "replicate",
    refPage: "replicatellm",
    description: "Replicate APIを使ってオープンソースモデルを実行できます",
    longDescription: `ReplicateはMLモデルの実行を容易にするホスティングサービスです。始めるには:\n1. [こちら](https://replicate.com)でAPIキーを取得\n2. 下に貼り付け\n3. モデルのプリセットを選択`,
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "ReplicateのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    icon: "replicate.png",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    packages: [
      models.llama3Chat,
      models.codeLlamaInstruct,
      models.wizardCoder,
      models.mistralOs,
      models.claude4Sonnet,
    ],
    apiKeyUrl: "https://replicate.com/account/api-tokens",
  },
  "llama.cpp": {
    title: "llama.cpp",
    provider: "llama.cpp",
    refPage: "llamacpp",
    description: "llama.cppサーバーをソースコードから実行している場合",
    longDescription: `llama.cppにはソースコードから実行できる[組み込みサーバー](https://github.com/ggerganov/llama.cpp/tree/master/examples/server#llamacppexampleserver)が付属しています。実行方法:

1. 次のコマンドでリポジトリをクローンしてください: \`git clone https://github.com/ggerganov/llama.cpp\`.
2. \`cd llama.cpp\`
3. \`make\` を実行してサーバーをビルドしてください。
4. 使いたいモデルをダウンロードし、\`llama.cpp/models\` ディレクトリに配置してください(モデルを見つける最良の場所は [The Bloke on HuggingFace](https://huggingface.co/TheBloke) です)
5. 以下のコマンドでllama.cppサーバーを実行してください(ダウンロードしたモデルに置き換えてください):

\`\`\`shell
.\\server.exe -c 4096 --host 0.0.0.0 -t 16 --mlock -m models/codellama-7b-instruct.Q8_0.gguf
\`\`\`

サーバーの起動が完了すると、Continueを使い始めることができます。`,
    icon: "llamacpp.png",
    tags: [ModelProviderTags.Local, ModelProviderTags.OpenSource],
    packages: openSourceModels,
    collectInputFor: [...completionParamsInputsConfigs],
    downloadUrl: "https://github.com/ggerganov/llama.cpp",
  },
  "openai-aiohttp": {
    title: "その他のOpenAI互換API",
    provider: "openai",
    description:
      "text-gen-webui、FastChat、LocalAI、llama-cpp-pythonなど、その他のOpenAI互換APIを使用している場合は、サーバーURLを入力するだけです",
    longDescription: `その他のOpenAI互換APIを使用している場合は、サーバーURLを入力するだけです。モデルサーバーのセットアップがまだ必要な場合は、以下のガイドをご利用ください:

- [text-gen-webui](https://github.com/oobabooga/text-generation-webui/tree/main/extensions/openai#setup--installation)
- [LocalAI](https://localai.io/basics/getting_started/)
- [llama-cpp-python](https://github.com/continuedev/ggml-server-example)
- [FastChat](https://github.com/lm-sys/FastChat/blob/main/docs/openai_api.md)`,
    params: {
      apiBase: "",
    },
    collectInputFor: [
      {
        ...apiBaseInput,
        defaultValue: "http://localhost:8000/v1/",
      },
      ...completionParamsInputsConfigs,
    ],
    icon: "openai.png",
    tags: [ModelProviderTags.Local, ModelProviderTags.OpenSource],
    packages: [
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "OpenAI",
        },
      },
      ...openSourceModels,
    ],
  },
  watsonx: {
    title: "IBM watsonx",
    provider: "watsonx",
    refPage: "watsonX",
    description:
      "ユースケースに応じて、IBMやその他のサードパーティの基盤モデルをお試しください。",
    longDescription: `**watsonx**はIBMが開発したもので、自然言語処理(NLP)、コンピュータビジョン、音声認識のタスクに使用できる、事前学習済みのAI基盤モデルを多数提供しています。

始めるには、watsonx SaaSに[登録](https://dataplatform.cloud.ibm.com/registration/stepone?context=wx)し、最初のプロジェクトを作成して[APIキー](https://www.ibm.com/docs/en/mas-cd/continuous-delivery?topic=cli-creating-your-cloud-api-key)を設定してください。`,
    collectInputFor: [
      {
        inputType: "text",
        key: "apiBase",
        label: "watsonx URL",
        placeholder: "例: http://us-south.dataplatform.cloud.ibm.com",
        required: true,
      },
      {
        inputType: "text",
        key: "projectId",
        label: "プロジェクトID",
        placeholder: "プロジェクトIDを入力",
        required: true,
      },
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "APIキー(SaaS)またはZenApiKey(ソフトウェア版)を入力",
        required: true,
      },
      {
        inputType: "text",
        key: "apiVersion",
        label: "APIバージョン",
        placeholder: "APIバージョンを入力",
        defaultValue: "2024-03-14",
        required: true,
      },
      {
        inputType: "text",
        key: "deploymentId",
        label: "デプロイメントID",
        placeholder: "モデルのデプロイメントIDを入力",
        required: false,
      },
      ...completionParamsInputsConfigs,
    ],
    apiKeyUrl:
      "https://dataplatform.cloud.ibm.com/registration/stepone?context=wx",
    icon: "WatsonX.png",
    tags: [ModelProviderTags.RequiresApiKey],
    packages: [
      models.granite3Instruct8b,
      models.granite3Instruct2b,
      models.graniteCode3b,
      models.graniteCode8b,
      models.graniteCode20b,
      models.graniteCode34b,
      models.graniteChat,
      models.MistralLarge,
      models.MetaLlama3,
    ],
  },
  sambanova: {
    title: "SambaNova",
    provider: "sambanova",
    refPage: "sambanova",
    description: "SambaNova Cloudで高速な推論性能を活用できます",
    icon: "sambanova.png",
    longDescription: `SambaNova Cloudは、世界記録級の性能とゼロデータ保持で大規模なオープンソースAIモデルを実行できるクラウドプラットフォームです。[こちら](http://cloud.sambanova.ai?utm_source=continue&utm_medium=external&utm_campaign=cloud_signup)で登録できます`,
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "SambaNova CloudのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      models.llama4Maverick,
      models.llama3370BInstruct,
      models.llama33Swallow70BInstruct,
      models.llama318BInstruct,
      models.deepseekR1DistillLlama70B,
      models.deepseekR1,
      models.deepseekV3,
      models.deepseekV31,
      models.qwen332B,
      models.gptOss120b,
    ],
    apiKeyUrl: "https://cloud.sambanova.ai/apis",
  },
  cerebras: {
    title: "Cerebras",
    provider: "cerebras",
    icon: "cerebras.png",
    description:
      "Cerebras InferenceはLLMモデルの高速推論のためのカスタムシリコンです。",
    longDescription:
      "APIキーは[こちら](https://cloud.cerebras.ai/)で取得できます。",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "CerebrasのAPIキーを入力",
        required: true,
      },
    ],
    packages: [
      models.llama3170bChat,
      models.llama318bChat,
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "Cerebras",
        },
      },
    ],
    apiKeyUrl: "https://cloud.cerebras.ai/",
  },
  vertexai: {
    title: "VertexAI",
    provider: "vertexai",
    description: "対応しているVertex AIモデルを使用できます",
    longDescription:
      "対応しているVertex AIモデルを使用します - 認証については[こちら](https://cloud.google.com/docs/authentication/provide-credentials-adc)をご覧ください",
    icon: "vertexai.png",
    packages: [models.mistralLarge],
    collectInputFor: [
      {
        inputType: "project",
        key: "projectId",
        label: "プロジェクトID",
        placeholder: "Vertex AIのプロジェクトIDを入力",
        required: true,
      },
      {
        inputType: "region",
        key: "region",
        label: "リージョン",
        placeholder: "Vertex AIのリージョンを入力",
        required: true,
      },

      ...completionParamsInputsConfigs,
    ],
  },
  askSage: {
    title: "Ask Sage",
    provider: "askSage",
    icon: "ask-sage.png",
    description:
      "Ask Sage APIはOpenAI、Anthropic、Meta、Mistralなどを含むLLMへのシームレスなアクセスを提供します。",
    longDescription: `Ask Sage APIにアクセスするには、[Ask Sageプラットフォーム](https://chat.asksage.ai/)でAPIキーを取得してください。`,
    tags: [ModelProviderTags.RequiresApiKey],
    params: {
      apiKey: "",
      apiBase: "https://api.asksage.ai/server/",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "Ask SageのAPIキーを入力",
        required: true,
      },
      {
        inputType: "text",
        key: "apiBase",
        label: "API Base URL",
        placeholder: "Ask SageのAPIベースURLを入力",
        required: true,
        defaultValue: "https://api.asksage.ai/server/",
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      models.asksageclaude45sonnet,
      models.asksageclaude4sonnet,
      models.asksageclaude41opus,
      models.asksageclaude35Sonnet,
      models.asksageclaude37sonnet,
      models.asksageclaude35gov,
      models.asksageclaude37sonnetgov,
      models.asksageclaude4s,
      models.asksageclaude4o,
      models.asksageclaude45sonnetgov,
      models.asksageclaude45opus,
      models.asksageclaude45haiku,
      models.asksagegemini25Pro,
      models.asksagegemini25flash,
      models.asksagegpt5,
      models.asksagegpt5nano,
      models.asksagegpt5mini,
      models.asksagegpt51,
      models.asksagegpt52,
      models.asksagegpt03mini,
      models.asksagegpt4o,
      models.asksagegpt4omini,
      models.asksagegpt4gov,
      models.asksagegpt4ogov,
      models.asksagegpt35,
      models.asksagegpt35gov,
      models.asksagegpt4ominigov,
      models.asksagegpt4,
      models.asksagegpto1,
      models.asksagegpt41,
      models.asksagegpt41mini,
      models.asksagegpt41nano,
      models.asksagegpto3,
      models.asksagegpt04mini,
      models.asksagenovalite,
      models.asksagegroq70b,
      models.asksagegroqllama33,
      models.asksagegroqllama4scout,
      models.asksagegrok4,
    ],
    apiKeyUrl: "https://chat.asksage.ai/",
  },
  nebius: {
    title: "Nebius AI Studio",
    provider: "nebius",
    refPage: "nebius",
    description: "Nebius APIを使ってオープンソースモデルを実行できます",
    longDescription: `Nebius AI Studioは$100のトライアルを提供する低価格のホスティングサービスです。始めるには:\n1. [こちら](https://studio.nebius.ai)でAPIキーを取得\n2. 下に貼り付け\n3. モデルのプリセットを選択`,
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "Nebius AI StudioのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    icon: "nebius.png",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    packages: [
      models.deepseekR1Chat,
      models.deepseekV3Chat,
      models.QwenQwQ_32b_preview,
      models.Qwen25Coder_32b,
      models.llama318bChat,
      models.llama3170bChat,
      models.llama31405bChat,
      models.llama3170bNemotron,
      models.mistral8x7b,
      models.mistral8x22b,
      models.mistralNemo,
      models.phi3mini,
      models.phi3medium,
      models.gemma2_2b,
      models.gemma2_9b,
      models.Qwen2Coder,
      models.deepseekCoder2Lite,
      models.olmo7b,
    ],
    apiKeyUrl: "https://studio.nebius.ai/settings/api-keys",
  },
  siliconflow: {
    title: "SiliconFlow",
    provider: "siliconflow",
    icon: "siliconflow.png",
    description: "SiliconFlowは低価格なオープンソースモデルを提供しています。",
    longDescription:
      "SiliconFlowを始めるには、公式サイト[こちら](https://cloud.siliconflow.cn/account/ak)でAPIキーを取得してください。",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "SiliconFlowのAPIキーを入力",
        required: true,
      },
    ],
    packages: [
      models.QwenQwQ_32b_preview,
      models.Qwen25Coder_32b,
      models.Hunyuan_a52b,
      models.Llama31Nemotron_70b,
    ],
    apiKeyUrl: "https://cloud.siliconflow.cn/account/ak",
  },
  tensorix: {
    title: "Tensorix",
    provider: "tensorix",
    description:
      "TensorixはDeepSeek、Llama、Qwen、GLMなどへアクセスできるOpenAI互換APIゲートウェイです。",
    longDescription:
      "Tensorixを使うには、[app.tensorix.ai](https://app.tensorix.ai)でアカウントを作成しAPIキーを取得してください。",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "TensorixのAPIキーを入力",
        required: true,
      },
    ],
    packages: [{ ...models.AUTODETECT }],
    apiKeyUrl: "https://app.tensorix.ai",
  },
  venice: {
    title: "Venice",
    provider: "venice",
    icon: "venice.png",
    description: "Venice.",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "VeniceのAPIキーを入力",
        required: true,
      },
    ],
    packages: [{ ...models.AUTODETECT }],
    apiKeyUrl: "https://venice.ai/chat",
  },
  tars: {
    title: "Tetrate Agent Router Service",
    provider: "tars",
    icon: "TetrateAgentRouterService.png",
    description: "さまざまなモデルで高速推論を行うTARS API",
    tags: [ModelProviderTags.RequiresApiKey],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "Tetrate Agent Router ServiceのAPIキーを入力",
        required: true,
      },
    ],
    packages: [
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "TARS",
        },
      },
    ],
    apiKeyUrl: "https://api.router.tetrate.ai/",
  },
  clawrouter: {
    title: "ClawRouter",
    provider: "clawrouter",
    refPage: "clawrouter",
    description:
      "各リクエストに対して最も低価格で実行可能なモデルを自動選択する、オープンソースのLLMルーター",
    longDescription: `[ClawRouter](https://github.com/BlockRunAI/ClawRouter)は、プロンプトの複雑さに基づいて各リクエストに実行可能な最も低価格なモデルを自動選択するオープンソースのLLMルーターです。混合推論コストで78〜96%のコスト削減を実現します。

使い始める手順:
1. ClawRouterをインストール: \`npx clawrouter\`
2. ルーターはローカルで \`http://localhost:1337\` に起動します
3. 初回実行時にウォレットが自動生成されます
4. 下にモデルのプリセットを選択してください

**支払いオプション:**
- \`blockrun/free\` — 支払い不要(無料ティアのモデル)
- \`blockrun/eco\` — エコティア(ウォレットにUSDCをチャージ)
- \`blockrun/auto\` — 完全ルーティング(ウォレットにUSDCをチャージ)

SolanaまたはBase上のUSDCでウォレットにチャージしてください。ClawRouterはx402マイクロ決済により、シームレスな従量課金を実現します。`,
    icon: "clawrouter.png",
    tags: [ModelProviderTags.Local, ModelProviderTags.OpenSource],
    packages: [
      models.clawrouterAuto,
      models.clawrouterFree,
      models.clawrouterEco,
      models.clawrouterPremium,
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "ClawRouter",
        },
      },
    ],
    collectInputFor: [
      {
        ...apiBaseInput,
        defaultValue: "http://localhost:1337/v1/",
      },
      ...completionParamsInputsConfigs,
    ],
    downloadUrl: "https://github.com/BlockRunAI/ClawRouter",
  },
  nous: {
    title: "Nous Research",
    provider: "nous",
    refPage: "nous",
    description:
      "Nous Researchは高度な推論能力を備えたOpenAI互換APIを通じてHermesモデルを提供しています。",
    longDescription:
      "Nous Researchは指示追従と推論に優れたHermes 3およびHermes 4を含むHermesモデルを提供しています。APIキーは[portal.nousresearch.com](https://portal.nousresearch.com)で取得してください。",
    icon: "nous.png",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    params: {
      apiBase: "https://inference-api.nousresearch.com/v1",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "APIキー",
        placeholder: "Nous ResearchのAPIキーを入力",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      models.hermes43_36b,
      models.hermes4_70b,
      models.hermes4_405b,
      models.hermes3Llama31_70b,
      models.hermes3Llama31_405b,
    ],
    apiKeyUrl: "https://portal.nousresearch.com",
  },
};
