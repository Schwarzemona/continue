// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { ILLM } from "core";
import { ModelProviderTags } from "../../../components/modelSelection/utils";
import { InputDescriptor } from "./providers";

// A dimension is like parameter count - 7b, 13b, 34b, etc.
// You would set options to the field that should be changed for that option in the params field of ModelPackage
export interface PackageDimension {
  name: string;
  description: string;
  options: { [key: string]: { [key: string]: any } };
}

export interface DisplayInfo {
  title: string;
  icon?: string;
}

export interface ModelPackage {
  title: string;
  icon?: string;
  collectInputFor?: InputDescriptor[];
  description: string;
  refUrl?: string;
  tags?: ModelProviderTags[];
  params: {
    model: ILLM["model"];
    templateMessages?: ILLM["templateMessages"];
    contextLength?: ILLM["contextLength"];
    stopTokens?: string[];
    promptTemplates?: ILLM["promptTemplates"];
    replace?: [string, string][];
    [key: string]: any;
  };
  dimensions?: PackageDimension[];
  providerOptions?: string[];
  isOpenSource: boolean;
}

export const models: { [key: string]: ModelPackage } = {
  hermes3Llama31_405b: {
    title: "Hermes 3 Llama 3.1 405B",
    description:
      "Nous ResearchのHermes 3。Llama 3.1 405Bを基盤とした、強力な推論とツール使用能力を持つ指示チューニングモデルです。",
    refUrl: "https://nousresearch.com/hermes3",
    params: {
      title: "Hermes 3 Llama 3.1 405B",
      model: "Hermes-3-Llama-3.1-405B",
      contextLength: 32_000,
    },
    icon: "nous.png",
    providerOptions: ["nous"],
    isOpenSource: true,
  },
  hermes3Llama31_70b: {
    title: "Hermes 3 Llama 3.1 70B",
    description:
      "Nous ResearchのHermes 3。Llama 3.1 70Bを基盤とし、指示追従と推論に優れています。",
    refUrl: "https://nousresearch.com/hermes3",
    params: {
      title: "Hermes 3 Llama 3.1 70B",
      model: "Hermes-3-Llama-3.1-70B",
      contextLength: 32_000,
    },
    icon: "nous.png",
    providerOptions: ["nous"],
    isOpenSource: true,
  },
  hermes4_405b: {
    title: "Hermes 4 405B",
    description:
      "Nous ResearchのHermes 4。Thinkingタグによる思考の連鎖推論を強化しています。",
    refUrl: "https://nousresearch.com",
    params: {
      title: "Hermes 4 405B",
      model: "Hermes-4-405B",
      contextLength: 128_000,
    },
    icon: "nous.png",
    providerOptions: ["nous"],
    isOpenSource: true,
  },
  hermes4_70b: {
    title: "Hermes 4 70B",
    description:
      "推論能力と128kコンテキストを備えたNous ResearchのHermes 4 70B。",
    refUrl: "https://nousresearch.com",
    params: {
      title: "Hermes 4 70B",
      model: "Hermes-4-70B",
      contextLength: 128_000,
    },
    icon: "nous.png",
    providerOptions: ["nous"],
    isOpenSource: true,
  },
  hermes43_36b: {
    title: "Hermes 4.3 36B",
    description:
      "128kコンテキストを持つコンパクトな推論モデル、Nous ResearchのHermes 4.3 36B。",
    refUrl: "https://nousresearch.com",
    params: {
      title: "Hermes 4.3 36B",
      model: "Hermes-4.3-36B",
      contextLength: 128_000,
    },
    icon: "nous.png",
    providerOptions: ["nous"],
    isOpenSource: true,
  },
  deepseekV3Chat: {
    title: "deepseek v3",
    description: "DeepSeek製の会話向けモデル",
    refUrl: "",
    params: {
      title: "deepseek_v3",
      model: "deepseek/deepseek_v3",
      contextLength: 2048,
    },
    icon: "deepseek.png",
    dimensions: [
      {
        name: "パラメータ数",
        description: "モデルのパラメータ数",
        options: {
          r1: {
            model: "deepseek/deepseek_v3",
            title: "deepseek_v3",
          },
        },
      },
    ],
    providerOptions: ["novita", "nebius"],
    isOpenSource: true,
  },
  deepseekR1Chat: {
    title: "deepseek r1",
    description: "DeepSeek製の会話向けモデル",
    refUrl: "",
    params: {
      title: "deepseek-r1",
      model: "deepseek/deepseek-r1",
      contextLength: 2048,
    },
    icon: "deepseek.png",
    dimensions: [
      {
        name: "パラメータ数",
        description: "モデルのパラメータ数",
        options: {
          r1: {
            model: "deepseek/deepseek-r1",
            title: "deepseek-r1",
          },
        },
      },
    ],
    providerOptions: ["novita", "nebius"],
    isOpenSource: true,
  },
  gptOss20B: {
    title: "gpt-oss-20b",
    description:
      "OpenAIの20Bオープンウェイトモデル。エージェントタスク向けのネイティブなツール使用と推論を備えています。",
    refUrl: "https://huggingface.co/openai/gpt-oss-20b",
    params: {
      title: "gpt-oss-20b",
      model: "openai/gpt-oss-20b",
      contextLength: 128_000,
    },
    icon: "openai.png",
    dimensions: [
      {
        name: "プロバイダー",
        description: "このモデルに使用するプロバイダー",
        options: {
          vllm: {
            model: "openai/gpt-oss-20b",
            title: "gpt-oss-20b (vLLM)",
          },
          ovhcloud: {
            model: "gpt-oss-20b",
            title: "gpt-oss-20b (OVHcloud)",
            contextLength: 131072,
          },
        },
      },
    ],
    providerOptions: ["vllm", "ovhcloud"],
    isOpenSource: true,
  },
  gptOss120B: {
    title: "gpt-oss-120b",
    description:
      "OpenAIの120Bフラッグシップオープンウェイトモデル。複雑で高度な推論を要するエージェントワークフロー向けに構築されました。",
    refUrl: "https://huggingface.co/openai/gpt-oss-120b",
    params: {
      title: "gpt-oss-120b",
      model: "openai/gpt-oss-120b",
      contextLength: 128_000,
    },
    icon: "openai.png",
    dimensions: [
      {
        name: "プロバイダー",
        description: "このモデルに使用するプロバイダー",
        options: {
          vllm: {
            model: "openai/gpt-oss-120b",
            title: "gpt-oss-120b (vLLM)",
          },
          ovhcloud: {
            model: "gpt-oss-120b",
            title: "gpt-oss-120b (OVHcloud)",
            contextLength: 131072,
          },
        },
      },
    ],
    providerOptions: ["vllm", "ovhcloud"],
    isOpenSource: true,
  },
  llama318BChat: {
    title: "Llama 3.1 8B",
    description: "Meta製の、会話向けにファインチューニングされたモデル",
    refUrl: "",
    params: {
      title: "Llama3.1-8b",
      model: "meta-llama/llama-3.1-8b-instruct",
      contextLength: 8192,
    },
    icon: "meta.png",
    dimensions: [
      {
        name: "パラメータ数",
        description: "モデルのパラメータ数",
        options: {
          "8b": {
            model: "meta-llama/llama-3.1-8b-instruct",
            title: "Llama3.1-8b",
          },
        },
      },
    ],
    providerOptions: ["novita"],
    isOpenSource: true,
  },
  mistralChat: {
    title: "Mistral Chat",
    description:
      "Mistral AIが作成したオープンウェイトモデルのシリーズ。コード生成などのタスクに優れています",
    params: {
      title: "Mistral",
      model: "mistralai/mistral-7b-instruct",
      contextLength: 4096,
    },
    dimensions: [
      {
        name: "パラメータ数",
        description: "モデルのパラメータ数",
        options: {
          "7b": {
            model: "mistralai/mistral-7b-instruct",
            title: "Mistral-7b",
          },
        },
      },
    ],
    icon: "mistral.png",
    providerOptions: ["novita"],
    isOpenSource: true,
  },
  llama31Chat: {
    title: "Llama3.1 Chat",
    description: "Meta製の、会話向けにファインチューニングされたモデル",
    refUrl: "",
    params: {
      title: "Llama3.1-8b",
      model: "llama3.1-8b",
      contextLength: 8192,
    },
    icon: "meta.png",
    dimensions: [
      {
        name: "パラメータ数",
        description: "モデルのパラメータ数",
        options: {
          "8b": {
            model: "llama3.1-8b",
            title: "Llama3.1-8b",
          },
          "70b": {
            model: "llama3.1-70b",
            title: "Llama3.1-70b",
          },
          "405b": {
            model: "llama3.1-405b",
            title: "Llama3.1-405b",
          },
        },
      },
    ],
    providerOptions: [
      "ollama",
      "lmstudio",
      "together",
      "llama.cpp",
      "replicate",
      "cerebras",
      "ovhcloud",
      "nebius",
      "scaleway",
    ],
    isOpenSource: true,
  },
  llama32Chat: {
    title: "Llama3.2 Chat",
    description:
      "Meta製の最新モデル、会話向けにファインチューニング済み。chat部分は変更されていないためLlama3.1を推奨します",
    refUrl: "",
    params: {
      title: "Llama3.2-11b",
      model: "llama3.2-11b",
      contextLength: 8192,
    },
    icon: "meta.png",
    dimensions: [
      {
        name: "パラメータ数",
        description: "モデルのパラメータ数",
        options: {
          "1b": {
            model: "llama3.2-1b",
            title: "Llama3.2-1b",
          },
          "3b": {
            model: "llama3.2-3b",
            title: "Llama3.2-3b",
          },
          "11b": {
            model: "llama3.2-11b",
            title: "Llama3.2-11b",
          },
          "90b": {
            model: "llama3.2-90b",
            title: "Llama3.2-90b",
          },
        },
      },
    ],
    providerOptions: ["ollama", "groq", "llama.cpp"],
    isOpenSource: true,
  },
  deepseek: {
    title: "DeepSeek Coder",
    description:
      "2兆トークン(80以上のプログラミング言語とリポジトリレベルのコーパスを含む)で事前学習されたモデル。",
    params: {
      title: "DeepSeek-7b",
      model: "deepseek-7b",
      contextLength: 4096,
    },
    icon: "deepseek.png",
    dimensions: [
      {
        name: "パラメータ数",
        description: "モデルのパラメータ数",
        options: {
          "1b": {
            model: "deepseek-1b",
            title: "DeepSeek-1b",
          },
          "7b": {
            model: "deepseek-7b",
            title: "DeepSeek-7b",
          },
          "33b": {
            model: "deepseek-33b",
            title: "DeepSeek-33b",
          },
        },
      },
    ],
    providerOptions: ["ollama", "lmstudio", "llama.cpp"],
    isOpenSource: true,
  },
  deepseekChatApi: {
    title: "DeepSeek Chat",
    description: "DeepSeekの、一般的な会話ユースケースに最適なモデルです。",
    params: {
      title: "DeepSeek Chat",
      model: "deepseek-chat",
      contextLength: 128_000,
    },
    icon: "deepseek.png",
    providerOptions: ["deepseek"],
    isOpenSource: false,
  },
  deepseekCoderApi: {
    title: "DeepSeek Coder",
    description:
      "2兆トークン(80以上のプログラミング言語とリポジトリレベルのコーパスを含む)で事前学習されたモデル。",
    params: {
      title: "DeepSeek Coder",
      model: "deepseek-coder",
      contextLength: 128_000,
    },
    icon: "deepseek.png",
    providerOptions: ["deepseek"],
    isOpenSource: false,
  },
  deepseekReasonerApi: {
    title: "DeepSeek Reasoner",
    description:
      "思考の連鎖を生成して応答の精度を高める、オープンソースの推論モデルです。",
    params: {
      title: "DeepSeek Reasoner",
      model: "deepseek-reasoner",
      contextLength: 64_000,
    },
    icon: "deepseek.png",
    providerOptions: ["deepseek"],
    isOpenSource: true,
  },
  deepseekCoder2Lite: {
    title: "DeepSeek Coder 2 Lite",
    description:
      "DeepSeek-Coder-V2-Lite-Instructは338のプログラミング言語をサポートし、最大128,000トークンのコンテキスト長を提供するオープンソースのコード言語モデルです。",
    params: {
      title: "DeepSeek-2-lite",
      model: "deepseek-2-lite",
      contextLength: 128_000,
    },
    icon: "deepseek.png",
    providerOptions: ["nebius"],
    isOpenSource: true,
  },
  exaone32B: {
    title: "EXAONE 4.0.1-32B",
    description:
      "LG AI Researchの32Bモデル。推論とエージェント型ツール使用能力を統合しています。",
    refUrl: "https://huggingface.co/LGAI-EXAONE/EXAONE-4.0.1-32B",
    params: {
      title: "EXAONE-4.0.1-32B",
      model: "LGAI-EXAONE/EXAONE-4.0.1-32B",
      contextLength: 131072,
    },
    providerOptions: ["openai"],
    isOpenSource: true,
  },
  exaone12B: {
    title: "EXAONE 4.0-1.2B",
    description:
      "ツール呼び出しサポートを維持しつつ、オンデバイス利用に適したコンパクトなEXAONE 4.0モデルです。",
    refUrl: "https://huggingface.co/LGAI-EXAONE/EXAONE-4.0-1.2B",
    params: {
      title: "EXAONE-4.0-1.2B",
      model: "LGAI-EXAONE/EXAONE-4.0-1.2B",
      contextLength: 65536,
    },
    providerOptions: ["openai"],
    isOpenSource: true,
  },
  moonshotChat: {
    title: "Moonshot Chat",
    description: "Moonshot AIは高性能な大規模言語モデルを提供しています",
    refUrl: "https://platform.moonshot.cn/",
    params: {
      title: "Moonshot-v1-8k",
      model: "moonshot-v1-8k",
      contextLength: 8192,
    },
    icon: "moonshot.png",
    dimensions: [
      {
        name: "コンテキストウィンドウ",
        description: "モデルのコンテキストウィンドウのサイズ",
        options: {
          "8K": {
            model: "moonshot-v1-8k",
            title: "Moonshot-v1-8k",
            contextLength: 8192,
          },
          "32K": {
            model: "moonshot-v1-32k",
            title: "Moonshot-v1-32k",
            contextLength: 32768,
          },
          "128K": {
            model: "moonshot-v1-128k",
            title: "Moonshot-v1-128k",
            contextLength: 131072,
          },
        },
      },
    ],
    providerOptions: ["moonshot"],
    isOpenSource: false,
  },
  kimiK2: {
    title: "Kimi K2",
    description:
      "Moonshot AIのKimi K2。コーディングとツール使用能力に優れた強力なMoEモデル",
    refUrl: "https://platform.moonshot.cn/",
    params: {
      title: "Kimi K2",
      model: "kimi-k2",
      contextLength: 128000,
    },
    icon: "moonshot.png",
    providerOptions: ["moonshot"],
    isOpenSource: false,
  },
  kimiK25: {
    title: "Kimi K2.5",
    description: "Moonshot AIのKimi K2.5。推論を強化した最新世代のモデル",
    refUrl: "https://platform.moonshot.cn/",
    params: {
      title: "Kimi K2.5",
      model: "kimi-k2.5",
      contextLength: 128000,
    },
    icon: "moonshot.png",
    providerOptions: ["moonshot"],
    isOpenSource: false,
  },
  glm5: {
    title: "GLM-5",
    description: "128kコンテキストに対応したZ.aiのフラッグシップモデルGLM-5",
    refUrl: "https://z.ai/model-api",
    params: {
      title: "GLM-5",
      model: "glm-5",
      contextLength: 128000,
    },
    icon: "zai.svg",
    providerOptions: ["zAI"],
    isOpenSource: false,
  },
  glm47: {
    title: "GLM-4.7",
    description: "128kコンテキストに対応したZ.aiの最新モデルGLM-4.7",
    refUrl: "https://z.ai/model-api",
    params: {
      title: "GLM-4.7",
      model: "glm-4.7",
      contextLength: 128000,
    },
    icon: "zai.svg",
    providerOptions: ["zAI"],
    isOpenSource: false,
  },
  glm45: {
    title: "GLM-4.5",
    description: "128kコンテキストに対応したZ.aiのGLM-4.5モデル",
    refUrl: "https://z.ai/model-api",
    params: {
      title: "GLM-4.5",
      model: "glm-4.5",
      contextLength: 128000,
    },
    icon: "zai.svg",
    providerOptions: ["zAI"],
    isOpenSource: false,
  },
  mistralOs: {
    title: "Mistral",
    description:
      "Mistral AIが作成したオープンウェイトモデルのシリーズ。コード生成などのタスクに優れています",
    params: {
      title: "Mistral",
      model: "mistral-7b",
      contextLength: 4096,
    },
    dimensions: [
      {
        name: "パラメータ数",
        description: "モデルのパラメータ数",
        options: {
          "7b": {
            model: "mistral-7b",
            title: "Mistral-7b",
          },
          "8x7b (MoE)": {
            model: "mistral-8x7b",
            title: "Mixtral",
          },
          "8x22b (MoE)": {
            model: "mistral-8x22b",
            title: "Mixtral",
          },
        },
      },
    ],
    icon: "mistral.png",
    providerOptions: [
      "ollama",
      "lmstudio",
      "together",
      "ovhcloud",
      "llama.cpp",
      "replicate",
      "nebius",
    ],
    isOpenSource: true,
  },
  codeLlamaInstruct: {
    title: "CodeLlama Instruct",
    description:
      "Meta製の、コード生成と会話向けにファインチューニングされたモデル",
    refUrl: "",
    params: {
      title: "CodeLlama-7b",
      model: "codellama-7b",
      contextLength: 4096,
    },
    icon: "meta.png",
    dimensions: [
      {
        name: "パラメータ数",
        description: "モデルのパラメータ数",
        options: {
          "7b": {
            model: "codellama-7b",
            title: "CodeLlama-7b",
          },
          "13b": {
            model: "codellama-13b",
            title: "CodeLlama-13b",
          },
          "34b": {
            model: "codellama-34b",
            title: "CodeLlama-34b",
          },
          "70b": {
            model: "codellama-70b",
            title: "Codellama-70b",
          },
        },
      },
    ],
    providerOptions: [
      "ollama",
      "lmstudio",
      "together",
      "llama.cpp",
      "replicate",
    ],
    isOpenSource: true,
  },
  llama38bChat: {
    title: "Llama3 8b",
    description:
      "Meta製の最新のLlamaモデル、会話向けにファインチューニング済み",
    refUrl: "",
    params: {
      title: "Llama3-8b",
      model: "llama3-8b",
      contextLength: 8192,
    },
    icon: "meta.png",
    providerOptions: ["groq"],
    isOpenSource: false,
  },
  llama370bChat: {
    title: "Llama3 70b Chat",
    description:
      "Meta製の最新のLlamaモデル、会話向けにファインチューニング済み",
    refUrl: "",
    params: {
      title: "Llama3-70b",
      model: "llama3-70b",
      contextLength: 8192,
    },
    icon: "meta.png",
    providerOptions: ["groq"],
    isOpenSource: false,
  },
  llama318bChat: {
    title: "Llama3.1 8b Chat",
    description: "Meta製の、会話向けにファインチューニングされたモデル",
    refUrl: "",
    params: {
      title: "Llama3.1-8b",
      model: "llama3.1-8b",
      contextLength: 8192,
    },
    icon: "meta.png",
    providerOptions: ["groq", "scaleway", "nebius"],
    isOpenSource: false,
  },
  llama3370bChat: {
    title: "Llama3.3 70b Chat",
    description: "Meta製の、会話向けにファインチューニングされたモデル",
    refUrl: "",
    params: {
      title: "Llama3.3-70b",
      model: "llama3.3-70b",
      contextLength: 65536,
    },
    icon: "meta.png",
    providerOptions: ["ovhcloud"],
    isOpenSource: false,
  },
  llama3170bChat: {
    title: "Llama3.1 70b Chat",
    description: "Meta製の、会話向けにファインチューニングされたモデル",
    refUrl: "",
    params: {
      title: "Llama3.1-70b",
      model: "llama3.1-70b",
      contextLength: 8192,
    },
    icon: "meta.png",
    providerOptions: ["groq", "ovhcloud", "scaleway", "nebius"],
    isOpenSource: false,
  },
  llama31405bChat: {
    title: "Llama3.1 405b Chat",
    description: "Meta製の、会話向けにファインチューニングされたモデル",
    refUrl: "",
    params: {
      title: "Llama3.1-405b",
      model: "llama3.1-405b",
      contextLength: 8192,
    },
    icon: "meta.png",
    providerOptions: ["nebius"],
    isOpenSource: false,
  },
  llama3170bNemotron: {
    title: "Llama 3.1 Nemotron 70B",
    description:
      "Llama-3.1-Nemotron-70B-Instructは、NVIDIAがユーザーのクエリに対するLLM生成応答の有用性を向上させるためにカスタマイズした大規模言語モデルです。",
    params: {
      title: "Llama 3.1 Nemotron 70B",
      model: "llama3.1-70b-nemotron",
      contextLength: 128_000,
    },
    icon: "meta.png",
    isOpenSource: true,
  },
  llama321bChat: {
    title: "Llama3.2 1b Chat",
    description:
      "Meta製の最新ウルトラ軽量モデル、会話向けにファインチューニング済み",
    refUrl: "",
    params: {
      title: "Llama3.2-1b",
      model: "llama3.2-1b",
      contextLength: 8192,
    },
    icon: "meta.png",
    providerOptions: ["ollama", "groq", "llama.cpp", "nebius"],
    isOpenSource: false,
  },
  llama323bChat: {
    title: "Llama3.2 3b Chat",
    description: "Meta製の最新軽量モデル、会話向けにファインチューニング済み",
    refUrl: "",
    params: {
      title: "Llama3.2-3b",
      model: "llama3.2-3b",
      contextLength: 8192,
    },
    icon: "meta.png",
    providerOptions: ["ollama", "groq", "llama.cpp", "together"],
    isOpenSource: false,
  },
  llama3211bChat: {
    title: "Llama3.2 11b Chat",
    description: "Meta製の最新軽量マルチモーダルモデル",
    refUrl: "",
    params: {
      title: "Llama3.2-11b",
      model: "llama3.2-11b",
      contextLength: 8192,
    },
    icon: "meta.png",
    providerOptions: ["ollama", "groq", "llama.cpp", "together"],
    isOpenSource: false,
  },
  llama3290bChat: {
    title: "Llama3.2 90b Chat",
    description: "Meta製の最新軽量マルチモーダルモデル",
    refUrl: "",
    params: {
      title: "Llama3.2-90b",
      model: "llama3.2-90b",
      contextLength: 8192,
    },
    icon: "meta.png",
    providerOptions: ["ollama", "groq", "llama.cpp"],
    isOpenSource: false,
  },
  llama3Chat: {
    title: "Llama3 Chat",
    description: "Meta製の、会話向けにファインチューニングされたモデル",
    refUrl: "",
    params: {
      title: "Llama3-8b",
      model: "llama3-8b",
      contextLength: 8192,
    },
    icon: "meta.png",
    dimensions: [
      {
        name: "パラメータ数",
        description: "モデルのパラメータ数",
        options: {
          "8b": {
            model: "llama3-8b",
            title: "Llama3-8b",
          },
          "70b": {
            model: "llama3-70b",
            title: "Llama3-70b",
          },
        },
      },
    ],
    providerOptions: [
      "ollama",
      "lmstudio",
      "together",
      "ovhcloud",
      "llama.cpp",
      "replicate",
      "nebius",
    ],
    isOpenSource: true,
  },
  graniteCodeOpenSource: {
    title: "Granite Code",
    description:
      "GraniteモデルシリーズはIBMが訓練した高密度デコーダー専用モデルのグループで、生成タスクに特に適しています。",
    params: {
      model: "granite-code",
      contextLength: 20_000,
      title: "Granite Code",
    },
    providerOptions: ["ollama", "lmstudio", "llama.cpp", "replicate"],
    icon: "ibm.png",
    isOpenSource: true,
    dimensions: [
      {
        name: "パラメータ数",
        description: "モデルのパラメータ数",
        options: {
          "3b": {
            model: "granite-code-3b",
            title: "Granite Code 3B",
          },
          "8b": {
            model: "granite-code-8b",
            title: "Granite Code 8B",
          },
          "20b": {
            model: "granite-code-20b",
            title: "Granite Code 20B",
          },
          "34b": {
            model: "granite-code-34b",
            title: "Granite Code 34B",
          },
        },
      },
    ],
  },
  wizardCoder: {
    title: "WizardCoder",
    description:
      "WizardLMによるCodeLlamaベースのコード生成モデル。Pythonに焦点",
    refUrl: "",
    params: {
      title: "WizardCoder-7b",
      model: "wizardcoder-7b",
      contextLength: 4096,
    },
    icon: "wizardlm.png",
    dimensions: [
      {
        name: "パラメータ数",
        description: "モデルのパラメータ数",
        options: {
          "7b": {
            model: "wizardcoder-7b",
            title: "WizardCoder-7b",
          },
          "13b": {
            model: "wizardcoder-13b",
            title: "WizardCoder-13b",
          },
          "34b": {
            model: "wizardcoder-34b",
            title: "WizardCoder-34b",
          },
        },
      },
    ],
    providerOptions: ["ollama", "lmstudio", "llama.cpp", "replicate"],
    isOpenSource: true,
  },
  phindCodeLlama: {
    title: "Phind CodeLlama (34b)",
    description: "PhindによるCodeLlamaのファインチューンモデル",
    icon: "meta.png",
    params: {
      title: "Phind CodeLlama",
      model: "phind-codellama-34b",
      contextLength: 4096,
    },
    providerOptions: ["ollama", "lmstudio", "llama.cpp", "replicate"],
    isOpenSource: true,
  },
  codestral: {
    title: "Codestral",
    description:
      "CodestralはMistral AIが作成した中級生成モデルで、fill-in-the-middleやコード補完などのコーディングタスクに適しています。",
    params: {
      title: "Codestral",
      model: "codestral-latest",
      contextLength: 32000,
    },
    icon: "mistral.png",
    providerOptions: ["mistral"],
    isOpenSource: true,
  },
  codestralMamba: {
    title: "Codestral Mamba",
    description: "コード生成に特化したMamba 2言語モデルです。",
    params: {
      title: "Codestral Mamba",
      model: "codestral-mamba-latest",
      contextLength: 256_000,
    },
    icon: "mistral.png",
    providerOptions: ["ovhcloud", "mistral"],
    isOpenSource: true,
  },
  mistral7b: {
    title: "Mistral 7B",
    description:
      "Mistral AIがリリースした最初の高密度モデル。実験、カスタマイズ、高速な反復に最適。リリース当時は最大30Bパラメータのモデルに匹敵する能力を持っていました。",
    params: {
      title: "Mistral 7B",
      model: "open-mistral-7b",
      contextLength: 32000,
    },
    icon: "mistral.png",
    providerOptions: ["mistral"],
    isOpenSource: false,
  },
  mistral8x7b: {
    title: "Mixtral 8x7B",
    description:
      "スパースなMixture-of-Expertsモデル。最大45Bパラメータを活用しますが、推論時には約12Bのみを使用し、より多くのvRAMと引き換えに推論スループットを向上させます。",
    params: {
      title: "Mixtral 8x7B",
      model: "open-mixtral-8x7b",
      contextLength: 32000,
    },
    icon: "mistral.png",
    providerOptions: ["mistral"],
    isOpenSource: false,
  },
  mistral8x22b: {
    title: "Mistral 8x22B",
    description:
      "より大規模なスパースMixture-of-Expertsモデル。最大141Bパラメータを活用しますが、推論時には約39Bのみを使用し、より多くのvRAMと引き換えに推論スループットを向上させます。",
    params: {
      title: "Mistral 8x22B",
      model: "open-mixtral-8x22b",
      contextLength: 64000,
    },
    icon: "mistral.png",
    providerOptions: ["mistral"],
    isOpenSource: false,
  },
  mistralSmall: {
    title: "Mistral Small",
    description:
      "一括で実行できるシンプルなタスクに適しています(分類、カスタマーサポート、テキスト生成)",
    params: {
      title: "Mistral Small",
      model: "mistral-small-latest",
      contextLength: 32000,
    },
    icon: "mistral.png",
    providerOptions: ["mistral"],
    isOpenSource: false,
  },
  mistralLarge: {
    title: "Mistral Large",
    description:
      "Mistralのフラッグシップモデル。高度な推論能力を要する複雑なタスクや、高度に専門的なタスク(合成テキスト生成、コード生成、RAG、エージェント)に最適です。",
    params: {
      title: "Mistral Large",
      model: "mistral-large-latest",
      contextLength: 32000,
    },
    icon: "mistral.png",
    providerOptions: ["mistral"],
    isOpenSource: false,
  },
  mistralNemo: {
    title: "Mistral Nemo",
    description:
      "Mistral Nemo InstructはMistral AIとNVIDIAが開発した大規模言語モデルです。",
    params: {
      title: "Mistral Nemo",
      model: "mistral-nemo",
      contextLength: 128_000,
    },
    icon: "mistral.png",
    isOpenSource: true,
  },
  gemini25Pro: {
    title: "Gemini 2.5 Pro",
    description:
      "デフォルトで思考を行うGoogleのProモデル、最大64kの出力コンテキスト。推論を要する複雑なタスクに最適です。",
    params: {
      title: "Gemini 2.5 Pro",
      model: "gemini-2.5-pro",
      contextLength: 1_048_576,
      apiKey: "<API_KEY>",
    },
    icon: "gemini.png",
    providerOptions: ["gemini"],
    isOpenSource: false,
  },
  gemini31ProPreview: {
    title: "Gemini 3.1 Pro",
    description:
      "2Mのコンテキストウィンドウを備えたGoogleで最も有能なモデル。推論を要する複雑なタスクに最適です。",
    params: {
      title: "Gemini 3.1 Pro",
      model: "gemini-3.1-pro-preview",
      contextLength: 2_097_152,
      apiKey: "<API_KEY>",
    },
    icon: "gemini.png",
    providerOptions: ["gemini"],
    isOpenSource: false,
  },
  c4aiAyaExpanse8B: {
    title: "C4AI Aya Expanse 8B",
    description:
      "Aya Expanseはエンタープライズ規模のタスクに優れた超多言語大規模言語モデルです。",
    params: {
      model: "c4ai-aya-expanse-8b",
      contextLength: 8_000,
      title: "C4AI Aya Expanse 8B",
      apiKey: "",
    },
    providerOptions: ["cohere"],
    icon: "cohere.png",
    isOpenSource: false,
  },
  c4aiAyaExpanse32B: {
    title: "C4AI Aya Expanse 32B",
    description:
      "Aya Expanseはエンタープライズ規模のタスクに優れた超多言語大規模言語モデルです。",
    params: {
      model: "c4ai-aya-expanse-32b",
      contextLength: 128_000,
      title: "C4AI Aya Expanse 32B",
      apiKey: "",
    },
    providerOptions: ["cohere"],
    icon: "cohere.png",
    isOpenSource: false,
  },
  c4aiAyaVision8B: {
    title: "C4AI Aya Vision 8B",
    description:
      "Aya Visionは言語・テキスト・画像能力の重要ベンチマークに優れた、最先端のマルチモーダルかつ超多言語大規模言語モデルです。",
    params: {
      model: "c4ai-aya-vision-8b",
      contextLength: 16_000,
      title: "C4AI Aya Vision 8B",
      apiKey: "",
    },
    providerOptions: ["cohere"],
    icon: "cohere.png",
    isOpenSource: false,
  },
  c4aiAyaVision32B: {
    title: "C4AI Aya Vision 32B",
    description:
      "Aya Visionは言語・テキスト・画像能力の重要ベンチマークに優れた、最先端のマルチモーダルかつ超多言語大規模言語モデルです。",
    params: {
      model: "c4ai-aya-vision-32b",
      contextLength: 16_000,
      title: "C4AI Aya Vision 32B",
      apiKey: "",
    },
    providerOptions: ["cohere"],
    icon: "cohere.png",
    isOpenSource: false,
  },
  commandR032024: {
    title: "Command R 03-2024",
    description:
      "Command RはRAGとツール使用を対象としたスケーラブルな生成モデルで、エンタープライズ向け本番規模のAIを実現します。",
    params: {
      model: "command-r-03-2024",
      contextLength: 128_000,
      title: "Command R",
      apiKey: "",
    },
    providerOptions: ["cohere"],
    icon: "cohere.png",
    isOpenSource: false,
  },
  commandRPlus042024: {
    title: "Command R+ 04-2024",
    description:
      "Command R+はエンタープライズグレードのワークロードに対応するために設計された、最先端のRAG最適化モデルです。",
    params: {
      model: "command-r-plus-04-2024",
      contextLength: 128_000,
      title: "Command R+",
      apiKey: "",
    },
    providerOptions: ["cohere"],
    icon: "cohere.png",
    isOpenSource: false,
  },
  commandR082024: {
    title: "Command R 08-2024",
    description:
      "Command RはRAGとツール使用を対象としたスケーラブルな生成モデルで、エンタープライズ向け本番規模のAIを実現します。",
    params: {
      model: "command-r-08-2024",
      contextLength: 128_000,
      title: "Command R 08-2024",
      apiKey: "",
    },
    providerOptions: ["cohere"],
    icon: "cohere.png",
    isOpenSource: false,
  },
  commandRPlus082024: {
    title: "Command R+ 08-2024",
    description:
      "Command R+はエンタープライズグレードのワークロードに対応するために設計された、最先端のRAG最適化モデルです。",
    params: {
      model: "command-r-plus-08-2024",
      contextLength: 128_000,
      title: "Command R+ 08-2024",
      apiKey: "",
    },
    providerOptions: ["cohere"],
    icon: "cohere.png",
    isOpenSource: false,
  },
  commandR7B122024: {
    title: "Command R7B 12-2024",
    description:
      "Rシリーズで最も小さなモデルは、コモディティGPUやエッジデバイスで強力なAIアプリケーションを構築するためのトップクラスの速度・効率・品質を提供します。",
    params: {
      model: "command-r7b-12-2024",
      contextLength: 128_000,
      title: "Command R7B 12-2024",
      apiKey: "",
    },
    providerOptions: ["cohere"],
    icon: "cohere.png",
    isOpenSource: false,
  },
  commandR7BArabic022025: {
    title: "Command R7B Arabic 02-2025",
    description:
      "MENA地域の企業をサポートするため、高度なアラビア語能力に最適化された、当社の最先端の軽量マルチモーダルAIモデルです。",
    params: {
      model: "command-r7b-arabic-02-2025",
      contextLength: 128_000,
      title: "Command R7B Arabic 02-2025",
      apiKey: "",
    },
    providerOptions: ["cohere"],
    icon: "cohere.png",
    isOpenSource: false,
  },
  commandA032025: {
    title: "Command A 03-2025",
    description:
      "Command AはCohere史上最も高性能なモデルで、ツール使用、検索拡張生成(RAG)、エージェント、多言語ケースなどを含む実世界のエンタープライズタスクに優れています。",
    params: {
      model: "command-a-03-2025",
      contextLength: 256_000,
      title: "Command A 03-2025",
      apiKey: "",
    },
    providerOptions: ["cohere"],
    icon: "cohere.png",
    isOpenSource: false,
  },
  commandAVision072025: {
    title: "Command A Vision 07-2025",
    description:
      "Command A Visionは画像を処理できるCohere初のモデルで、チャート・グラフ・図の分析、表理解、OCR、ドキュメントQ&A、物体検出などのエンタープライズ用途に優れています。",
    params: {
      model: "command-a-vision-07-2025",
      contextLength: 128_000,
      title: "Command A Vision 07-2025",
      apiKey: "",
    },
    providerOptions: ["cohere"],
    icon: "cohere.png",
    isOpenSource: false,
  },
  commandAReasoning082025: {
    title: "Command A Reasoning 08-2025",
    description:
      "Command A ReasoningはCohere初の推論モデルで、出力生成前に‘考える’ことができ、23言語で微妙な問題解決やエージェント型タスクにおいて高い性能を発揮します。",
    params: {
      model: "command-a-reasoning-08-2025",
      contextLength: 256_000,
      title: "Command A Reasoning 08-2025",
      apiKey: "",
    },
    providerOptions: ["cohere"],
    icon: "cohere.png",
    isOpenSource: false,
  },
  commandATranslate082025: {
    title: "Command A Translate 08-2025",
    description:
      "Command A Translateは23言語で多様な翻訳タスクに優れた、Cohere最先端の機械翻訳モデルです",
    params: {
      model: "command-a-translate-08-2025",
      contextLength: 8_000,
      title: "Command A Translate 08-2025",
      apiKey: "",
    },
    providerOptions: ["cohere"],
    icon: "cohere.png",
    isOpenSource: false,
  },
  gpt5: {
    title: "GPT-5",
    description: "OpenAIの次世代・高インテリジェンスなフラッグシップモデル",
    params: {
      model: "gpt-5",
      contextLength: 400_000,
      title: "GPT-5",
    },
    providerOptions: ["openai"],
    icon: "openai.png",
    isOpenSource: false,
  },
  gpt5_1: {
    title: "GPT-5.1",
    description: "高度な推論と会話のためのOpenAIのGPT-5.1モデル",
    params: {
      model: "gpt-5.1",
      contextLength: 400_000,
      title: "GPT-5.1",
    },
    providerOptions: ["openai"],
    icon: "openai.png",
    isOpenSource: false,
  },
  gpt5Codex: {
    title: "GPT-5 Codex",
    description:
      "プログラミングタスクに最適化された、OpenAIで最も先進的なコード生成モデル",
    params: {
      model: "gpt-5-codex",
      contextLength: 400_000,
      title: "GPT-5 Codex",
    },
    providerOptions: ["openai"],
    icon: "openai.png",
    isOpenSource: false,
  },
  gpt4turbo: {
    title: "GPT-4 Turbo",
    description:
      "より長いコンテキスト長と画像サポートを備えた、GPT-4のより高速で高性能なバージョン",
    params: {
      model: "gpt-4-turbo",
      contextLength: 128_000,
      title: "GPT-4 Turbo",
    },
    providerOptions: ["openai"],
    icon: "openai.png",
    isOpenSource: false,
  },
  gpt4o: {
    title: "GPT-4o",
    description:
      "GPT-4のさらに高速なバージョンで、マルチモーダル能力が強化されています。",
    params: {
      model: "gpt-4o",
      contextLength: 128_000,
      title: "GPT-4o",
    },
    providerOptions: ["openai"],
    icon: "openai.png",
    isOpenSource: false,
  },
  gpt4omini: {
    title: "GPT-4o Mini",
    description: "gpt-3.5-turboの半額未満で、gpt-4に近い能力を持つモデルです。",
    params: {
      model: "gpt-4o-mini",
      contextLength: 128_000,

      title: "GPT-4o mini",
    },
    providerOptions: ["openai"],
    icon: "openai.png",
    isOpenSource: false,
  },
  gpt35turbo: {
    title: "GPT-3.5-Turbo",
    description: "能力はやや低めですが、より高速で低価格なOpenAIモデル",
    params: {
      model: "gpt-3.5-turbo",
      contextLength: 8096,
      title: "GPT-3.5-Turbo",
    },
    providerOptions: ["openai"],
    icon: "openai.png",
    isOpenSource: false,
  },
  claude46Sonnet: {
    title: "Claude Sonnet 4.6",
    description:
      "コーディング・推論・多言語性能に優れた、Anthropic最新で最も有能なSonnetモデルです。",
    params: {
      model: "claude-sonnet-4-6",
      contextLength: 200_000,
      title: "Claude Sonnet 4.6",
      apiKey: "",
    },
    providerOptions: ["anthropic", "replicate"],
    icon: "anthropic.png",
    isOpenSource: false,
  },
  claude46Opus: {
    title: "Claude Opus 4.6",
    description:
      "複雑な推論とエージェント型タスクで最高レベルの能力を誇る、Anthropicで最もインテリジェントなモデルです。",
    params: {
      model: "claude-opus-4-6",
      contextLength: 200_000,
      title: "Claude Opus 4.6",
      apiKey: "",
    },
    providerOptions: ["anthropic"],
    icon: "anthropic.png",
    isOpenSource: false,
  },
  claude45Sonnet: {
    title: "Claude Sonnet 4.5",
    description:
      "推論と多言語タスクで優れた性能を持つ前世代のSonnetモデルです。",
    params: {
      model: "claude-sonnet-4-5-20250929",
      contextLength: 200_000,
      title: "Claude Sonnet 4.5",
      apiKey: "",
    },
    providerOptions: ["anthropic", "replicate"],
    icon: "anthropic.png",
    isOpenSource: false,
  },
  claude45Haiku: {
    title: "Claude Haiku 4.5",
    description:
      "フロンティアに迫る知能を備えたAnthropic最速のモデルで、高速かつ正確な応答に最適です。",
    params: {
      model: "claude-haiku-4-5-20251001",
      contextLength: 200_000,
      title: "Claude Haiku 4.5",
      apiKey: "",
    },
    providerOptions: ["anthropic"],
    icon: "anthropic.png",
    isOpenSource: false,
  },
  claude4Sonnet: {
    title: "Claude Sonnet 4",
    description:
      "Claude 4シリーズで最もインテリジェントなモデル。Claude Opus 4よりも低コストです。",
    params: {
      model: "claude-4-sonnet-latest",
      contextLength: 200_000,
      title: "Claude 4 Sonnet",
      apiKey: "",
    },
    providerOptions: ["anthropic"],
    icon: "anthropic.png",
    isOpenSource: false,
  },
  claude4_5Opus: {
    title: "Claude Opus 4.5",
    description: "Claude 4.5シリーズで最も有能なモデル",
    params: {
      model: "claude-opus-4-5",
      contextLength: 200_000,
      title: "Claude Opus 4.5",
      apiKey: "",
    },
    providerOptions: ["anthropic"],
    icon: "anthropic.png",
    isOpenSource: false,
  },
  claude41Opus: {
    title: "Claude Opus 4.1",
    description: "Claude 4シリーズで最も有能なモデル",
    params: {
      model: "claude-opus-4-1-20250805",
      contextLength: 200_000,
      title: "Claude Opus 4.1",
      apiKey: "",
    },
    providerOptions: ["anthropic"],
    icon: "anthropic.png",
    isOpenSource: false,
  },
  graniteChat: {
    title: "Granite Chat 13b",
    description:
      "GraniteモデルシリーズはIBMが訓練した高密度デコーダー専用モデルのグループで、生成タスクに特に適しています。",
    params: {
      model: "ibm/granite-13b-chat-v2",
      contextLength: 8_000,
      title: "Granite Chat 13b",
    },
    providerOptions: ["watsonx"],
    icon: "WatsonX.png",
    isOpenSource: false,
  },
  graniteCode3b: {
    title: "Granite Code 3b",
    description:
      "GraniteモデルシリーズはIBMが訓練した高密度デコーダー専用モデルのグループで、生成タスクに特に適しています。",
    params: {
      model: "ibm/granite-3b-code-instruct",
      contextLength: 2_000,
      title: "Granite Code 3b",
    },
    providerOptions: ["watsonx"],
    icon: "WatsonX.png",
    isOpenSource: false,
  },
  graniteCode8b: {
    title: "Granite Code 8b",
    description:
      "GraniteモデルシリーズはIBMが訓練した高密度デコーダー専用モデルのグループで、生成タスクに特に適しています。",
    params: {
      model: "ibm/granite-8b-code-instruct",
      contextLength: 4_000,
      title: "Granite Code 8b",
    },
    providerOptions: ["watsonx"],
    icon: "WatsonX.png",
    isOpenSource: false,
  },
  graniteCode20b: {
    title: "Granite Code 20b",
    description:
      "GraniteモデルシリーズはIBMが訓練した高密度デコーダー専用モデルのグループで、生成タスクに特に適しています。",
    params: {
      model: "ibm/granite-20b-code-instruct",
      contextLength: 8_000,
      title: "Granite Code 20b",
    },
    providerOptions: ["watsonx"],
    icon: "WatsonX.png",
    isOpenSource: false,
  },
  graniteCode34b: {
    title: "Granite Code 34b",
    description:
      "GraniteモデルシリーズはIBMが訓練した高密度デコーダー専用モデルのグループで、生成タスクに特に適しています。",
    params: {
      model: "ibm/granite-34b-code-instruct",
      contextLength: 8_000,
      title: "Granite Code 34b",
    },
    providerOptions: ["watsonx"],
    icon: "WatsonX.png",
    isOpenSource: false,
  },
  granite3Instruct8b: {
    title: "Granite 3.0 8b Instruct",
    description:
      "GraniteモデルシリーズはIBMが訓練した高密度デコーダー専用モデルのグループで、生成タスクに特に適しています。",
    params: {
      model: "ibm/granite-3-8b-instruct",
      contextLength: 8_000,
      title: "Granite 3.0 8b Instruct",
    },
    providerOptions: ["watsonx"],
    icon: "WatsonX.png",
    isOpenSource: false,
  },
  granite3Instruct2b: {
    title: "Granite 3.0 2b Instruct",
    description:
      "GraniteモデルシリーズはIBMが訓練した高密度デコーダー専用モデルのグループで、生成タスクに特に適しています。",
    params: {
      model: "ibm/granite-3-2b-instruct",
      contextLength: 2_000,
      title: "Granite 3.0 2b Instruct",
    },
    providerOptions: ["watsonx"],
    icon: "WatsonX.png",
    isOpenSource: false,
  },
  MistralLarge: {
    title: "Mistral Large",
    description:
      "Mistral Largeは、Mistral AIが開発した最も先進的な大規模言語モデル(LLM)であり、並外れて強力なモデルです。",
    params: {
      model: "mistralai/mistral-large",
      contextLength: 20_000,
      title: "Mistral Large",
    },
    providerOptions: ["watsonx"],
    icon: "mistral.png",
    isOpenSource: false,
  },
  MetaLlama3: {
    title: "Llama 3.1",
    description:
      "Llama 3は最適化されたトランスフォーマーアーキテクチャを使用する自己回帰型言語モデルです。",
    params: {
      title: "Llama 3.1",
      model: "meta-llama/llama-3-1-8b-instruct",
      contextLength: 20_000,
    },
    icon: "meta.png",
    dimensions: [
      {
        name: "パラメータ数",
        description: "モデルのパラメータ数",
        options: {
          "8b": {
            model: "meta-llama/llama-3-1-8b-instruct",
            title: "Llama 3.1 8b",
          },
          "70b": {
            model: "meta-llama/llama-3-1-70b-instruct",
            title: "Llama 3.1 70b",
          },
        },
      },
    ],
    providerOptions: ["watsonx"],
    isOpenSource: false,
  },
  vertexMistralLarge: {
    title: "Mistral Large",
    description:
      "Mistralのフラッグシップモデル。高度な推論能力を要する複雑なタスクや、高度に専門的なタスク(合成テキスト生成、コード生成、RAG、エージェント)に最適です。",
    params: {
      title: "Mistral Large",
      model: "mistral-large",
      contextLength: 32000,
    },
    icon: "mistral.png",
    providerOptions: ["vertexai"],
    isOpenSource: false,
  },
  // OpenAI Models via Ask Sage
  asksagegpt4o: {
    title: "GPT-4o*",
    description:
      "GPT-4のさらに高速なバージョンで、マルチモーダル能力が強化されています。",
    params: {
      model: "gpt-4o",
      contextLength: 128_000,
      maxTokens: 16_384,
      title: "GPT-4o*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false,
  },
  asksagegpt4omini: {
    title: "GPT-4o Mini*",
    description: "gpt-3.5-turboの半額未満で、gpt-4に近い能力を持つモデルです。",
    params: {
      model: "gpt-4o-mini",
      contextLength: 128_000,
      maxTokens: 16_384,
      title: "GPT-4o mini*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false,
  },
  asksagegpt4gov: {
    title: "GPT-4 gov*",
    description:
      "米国政府向け。現在最も有能なモデル - GPT-4と同等ですが、米国政府による使用が承認されています。",
    params: {
      model: "gpt4-gov",
      contextLength: 128_000,
      maxTokens: 4096,
      title: "GPT-4 gov*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false,
  },
  asksagegpt4ogov: {
    title: "GPT-4o gov*",
    description:
      "米国政府向け。現在最も有能なモデル - GPT-4oと同等ですが、米国政府による使用が承認されています。",
    params: {
      model: "gpt-4o-gov",
      contextLength: 128_000,
      maxTokens: 4096,
      title: "GPT-4o-gov*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false,
  },
  asksagegpt35: {
    title: "GPT-3.5*",
    description: "Azure OpenAIのGPT 3.5モデルです。",
    params: {
      model: "gpt",
      contextLength: 4096,
      title: "GPT-3.5*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false,
  },
  asksagegpt35gov: {
    title: "GPT-3.5 gov*",
    description: "米国政府向け。低価格でROIに優れています。",
    params: {
      model: "gpt-gov",
      contextLength: 16834,
      maxTokens: 4096,
      title: "GPT-3.5 gov*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false,
  },
  asksagegpt4ominigov: {
    title: "GPT-4o-mini gov*",
    description: "OpenAIのGPT 4o-miniモデルです。",
    params: {
      model: "gpt-4o-mini-gov",
      contextLength: 128_000,
      maxTokens: 16_384,
      title: "GPT-4o-mini gov*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false,
  },
  asksagegpt4: {
    title: "GPT-4*",
    description: "GPT4はAsk Sageのトークンより約5倍、GPT3.5より約50倍高価です",
    params: {
      model: "gpt4",
      contextLength: 8_192,
      title: "GPT-4*",
      apiKey: "",
    },
    providerOptions: ["openai"],
    icon: "openai.png",
    isOpenSource: false,
  },
  asksagegpto1: {
    title: "GPT-o1*",
    description:
      "最新のOpenAI GPT-o1モデル。GPT4より手頃な価格です。画像(JPG、PNG、GIF、最大20MB)の取り込みと分析が可能です。",
    params: {
      model: "gpt-o1",
      contextLength: 128_000,
      maxTokens: 32_768,
      title: "GPT-o1*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false, // stopped here
  },
  asksagegpt41: {
    title: "GPT-4.1*",
    description: "Azure OpenAIのGPT 4.1モデルです。",
    params: {
      model: "gpt-4.1",
      contextLength: 1_000_000,
      maxTokens: 32_768,
      title: "GPT-4.1*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false,
  },
  asksagegpt41mini: {
    title: "GPT-4.1 mini*",
    description: "Azure OpenAIのGPT 4.1 miniモデルです。",
    params: {
      model: "gpt-4.1-mini",
      contextLength: 1_000_000,
      maxTokens: 32_768,
      title: "GPT-4.1 mini*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false,
  },
  asksagegpt41nano: {
    title: "GPT-4.1 nano*",
    description: "Azure OpenAIのGPT 4.1 nanoモデルです。",
    params: {
      model: "gpt-4.1-nano",
      contextLength: 1_000_000,
      maxTokens: 32_768,
      title: "GPT-4.1 nano*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false,
  },
  asksagegpt5: {
    title: "GPT-5*",
    description: "OpenAIのGPT-5モデル",
    params: {
      model: "gpt-5",
      contextLength: 272_000,
      maxTokens: 128_000,
      title: "GPT-5*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false,
  },
  asksagegpt5nano: {
    title: "GPT-5-nano*",
    description: "OpenAIのGPT-5-nanoモデル",
    params: {
      model: "gpt-5-nano",
      contextLength: 272_000,
      maxTokens: 128_000,
      title: "GPT-5-nano*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false,
  },
  asksagegpt5mini: {
    title: "GPT-5-mini*",
    description: "OpenAIのGPT-5-miniモデル",
    params: {
      model: "gpt-5-mini",
      contextLength: 272_000,
      maxTokens: 128_000,
      title: "GPT-5-mini*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false,
  },
  asksagegpto3: {
    title: "GPT-o3",
    description: "Azure OpenAIのGPT o3モデルです。",
    params: {
      model: "gpt-o3",
      contextLength: 200_000,
      maxTokens: 100_000,
      title: "GPT-o3",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false,
  },
  asksagegpt04mini: {
    title: "GPT-o4-mini",
    description: "Azure OpenAIのGPT o4-miniモデルです。",
    params: {
      model: "gpt-o4-mini",
      contextLength: 200_000,
      maxTokens: 100_000,
      title: "GPT-o4-mini",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false,
  },

  asksageclaude37sonnet: {
    title: "Claude 3.7 Sonnet",
    description: "Anthropicの3.7モデルです。",
    params: {
      model: "claude-37-sonnet",
      contextLength: 200_000,
      title: "Claude 3.7 Sonnet",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "anthropic.png",
    isOpenSource: false,
  },
  asksageclaude37sonnetgov: {
    title: "Claude 3.7 Sonnet gov*",
    description: "Anthropicの3.7 Sonnetモデルです。",
    params: {
      model: "aws-bedrock-claude-37-sonnet-gov",
      contextLength: 200_000,
      title: "Claude 3.7 Sonnet gov*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "anthropic.png",
    isOpenSource: false,
  },

  asksageclaude4s: {
    title: "Claude 4 Sonnet",
    description: "AnthropicのClaude 4 Sonnet",
    params: {
      model: "claude-4-sonnet",
      contextLength: 200_000,
      title: "Claude 4 Sonnet",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "anthropic.png",
    isOpenSource: false,
  },
  asksageclaude4o: {
    title: "Claude 4 Opus",
    description: "AnthropicのClaude 4 Opus",
    params: {
      model: "claude-4-opus",
      contextLength: 200_000,
      title: "Claude 4 Opus",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "anthropic.png",
    isOpenSource: false,
  },
  asksageclaude4sonnet: {
    title: "Claude 4 Sonnet*",
    description:
      "Anthropicで最も強力なモデル。エージェント型検索、コーディング、執筆など、複雑で推論を要するタスク向けに設計されています。",
    params: {
      model: "google-claude-4-sonnet",
      contextLength: 200_000,
      title: "Claude 4 Sonnet*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "anthropic.png",
    isOpenSource: false,
  },
  asksageclaude45sonnet: {
    title: "Claude Sonnet 4.5*",
    description:
      "Anthropicで最も強力なモデル。エージェント型検索、コーディング、執筆など、複雑で推論を要するタスク向けに設計されています。",
    params: {
      model: "google-claude-45-sonnet",
      contextLength: 200_000,
      title: "Claude Sonnet 4.5*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "anthropic.png",
    isOpenSource: false,
  },
  asksageclaude41opus: {
    title: "Claude 4.1 Opus*",
    description: "Claude 4.1 Opus",
    params: {
      model: "google-claude-4-opus",
      contextLength: 200_000,
      title: "Claude 4.1 Opus*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "anthropic.png",
    isOpenSource: false,
  },
  asksagenovalite: {
    title: "Nova Lite*",
    description: "AWS GovのNova Liteモデルです。",
    params: {
      model: "aws-bedrock-nova-lite-gov",
      contextLength: 300_000,
      title: "Nova Lite*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "aws.png",
    isOpenSource: false,
  },
  asksagegroqllama33: {
    title: "Llama 3.3",
    description: "Llama-3.3はGroqがカスタマイズした大規模言語モデルです。",
    params: {
      title: "Llama 3.3",
      model: "groq-llama33",
      contextLength: 128_000,
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "groq.png",
    isOpenSource: true,
  },
  asksagegroq70b: {
    title: "Groq-70B",
    description: "Groqがカスタマイズした大規模言語モデルです。",
    params: {
      title: "Groq-70B",
      model: "groq-70b",
      contextLength: 8_192,
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "groq.png",
    isOpenSource: true,
  },
  asksagegemini25Pro: {
    title: "Gemini 2.5 Pro*",
    description: "GoogleのGemini 2.5 Proモデル",
    params: {
      title: "Gemini 2.5 Pro*",
      model: "google-gemini-2.5-pro",
      contextLength: 1_000_000,
      apiKey: "",
    },
    icon: "gemini.png",
    providerOptions: ["askSage"],
    isOpenSource: false,
  },
  asksagegemini25flash: {
    title: "Gemini 2.5 Flash*",
    description: "GoogleのGemini 2.5 Flashモデル",
    params: {
      title: "Gemini 2.5 Flash*",
      model: "google-gemini-2.5-flash",
      contextLength: 1_000_000,
      apiKey: "",
    },
    icon: "gemini.png",
    providerOptions: ["askSage"],
    isOpenSource: false,
  },
  asksagegrok4: {
    title: "Grok 4",
    description:
      "xAI最新のフラッグシップモデル。自然言語・数学・推論で優れたパフォーマンスを提供します。",
    params: {
      title: "Grok 4",
      model: "xai-grok",
      contextLength: 256_000,
      apiKey: "",
    },
    icon: "xAI.png",
    providerOptions: ["askSage"],
    isOpenSource: false,
  },
  Qwen2Coder: {
    title: "Qwen 2.5 Coder 7b",
    description:
      "Qwen 2.5は最適化されたトランスフォーマーアーキテクチャを使用する自己回帰型言語モデルです。",
    params: {
      title: "Qwen 2.5 Coder 7b",
      model: "qwen-coder2.5-7b",
      contextLength: 32_000,
    },
    icon: "qwen.png",
    dimensions: [
      {
        name: "パラメータ数",
        description: "モデルのパラメータ数",
        options: {
          "7b": {
            model: "qwen-coder2.5-7b",
            title: "Qwen 2.5 Coder 7b",
          },
        },
      },
    ],
    providerOptions: ["nebius", "ncompass"],
    isOpenSource: true,
  },
  Qwen25Coder32b: {
    title: "Qwen 2.5 Coder 32b",
    description:
      "Qwen 2.5は最適化されたトランスフォーマーアーキテクチャを使用する自己回帰型言語モデルです。",
    params: {
      title: "Qwen 2.5 Coder 32b",
      model: "qwen2.5-coder-32b",
      contextLength: 32_000,
    },
    icon: "qwen.png",
    providerOptions: ["scaleway", "nebius", "ovhcloud", "ncompass"],
    isOpenSource: true,
  },
  Qwen3Coder30BA3B: {
    title: "Qwen 3 Coder 30B A3B",
    description:
      "Qwen3-Coder-30B-A3B-InstructはAlibaba Cloudの高度なコード特化LLMで、エージェント型コーディングタスクに優れ、大規模コードリポジトリを扱える長いコンテキスト長に対応しています。",
    refUrl: "https://huggingface.co/Qwen/Qwen3-Coder-30B-A3B-Instruct",
    params: {
      title: "Qwen 3 Coder 30B A3B",
      model: "qwen3-coder-30b-a3b",
      contextLength: 262144,
    },
    icon: "qwen.png",
    providerOptions: ["ovhcloud"],
    isOpenSource: true,
  },
  Qwen25VL72B: {
    title: "Qwen 2.5 VL 72B",
    description:
      "Qwen2.5-VLは高度な画像理解用に設計された強力な視覚言語モデルです。詳細な画像キャプション生成、ドキュメント分析、OCR、物体検出、視覚コンテンツに基づく質問への回答が可能です。",
    refUrl: "https://huggingface.co/Qwen/Qwen2.5-VL-72B-Instruct",
    params: {
      title: "Qwen 2.5 VL 72B",
      model: "qwen2.5-vl-72b",
      contextLength: 32768,
    },
    icon: "qwen.png",
    providerOptions: ["ovhcloud"],
    isOpenSource: true,
  },
  MistralSmall32: {
    title: "Mistral Small 3.2 24B",
    description:
      "Mistral Small 3 (2501)を発展させたMistral Small 3.2 (2506)は、最先端の視覚理解を追加し、テキスト性能を犠牲にせずにコンテキスト長を128kトークンまで拡張しています。",
    refUrl:
      "https://huggingface.co/mistralai/Mistral-Small-3.2-24B-Instruct-2506",
    params: {
      title: "Mistral Small 3.2 24B",
      model: "mistral-small-3.2-24b",
      contextLength: 131072,
    },
    icon: "mistral.png",
    providerOptions: ["ovhcloud"],
    isOpenSource: true,
  },
  grokCodeFast1: {
    title: "Grok Code Fast 1",
    description: "エージェント型コーディングに優れる、高速で経済的な推論モデル",
    refUrl: "https://docs.x.ai/docs/models/grok-code-fast-1",
    params: {
      title: "Grok Code Fast 1",
      model: "grok-code-fast-1",
      contextLength: 256000,
    },
    icon: "xAI.png",
    providerOptions: ["xAI"],
    isOpenSource: false,
  },
  grok4FastReasoning: {
    title: "Grok 4 Fast Reasoning",
    description: "コスト効率の良い推論モデルにおけるxAIの最新の進化",
    refUrl: "https://docs.x.ai/docs/models/grok-4-fast-reasoning",
    params: {
      title: "Grok 4 Fast Reasoning",
      model: "grok-4-fast-reasoning",
      contextLength: 2_000_000,
    },
    icon: "xAI.png",
    providerOptions: ["xAI"],
    isOpenSource: false,
  },
  grok4FastNonReasoning: {
    title: "Grok 4 Fast Non-Reasoning",
    description: "コスト効率の良いモデルにおけるxAIの最新の進化",
    refUrl: "https://docs.x.ai/docs/models/grok-4-fast-non-reasoning",
    params: {
      title: "Grok 4 Fast Non-Reasoning",
      model: "grok-4-fast-non-reasoning",
      contextLength: 2_000_000,
    },
    icon: "xAI.png",
    providerOptions: ["xAI"],
    isOpenSource: false,
  },
  grok41FastReasoning: {
    title: "Grok 4.1 Fast Reasoning",
    description:
      "複雑タスクで優れたパフォーマンスを発揮する、xAIのアップグレード済み推論モデル。",
    refUrl: "https://docs.x.ai/docs/models/grok-4-1-fast-reasoning",
    params: {
      title: "Grok 4.1 Fast Reasoning",
      model: "grok-4-1-fast-reasoning",
      contextLength: 2_000_000,
    },
    icon: "xAI.png",
    providerOptions: ["xAI"],
    isOpenSource: false,
  },
  grok41FastNonReasoning: {
    title: "Grok 4.1 Fast Non-Reasoning",
    description:
      "速度と効率に最適化された、xAIのアップグレード済み非推論モデル。",
    refUrl: "https://docs.x.ai/docs/models/grok-4-1-fast-non-reasoning",
    params: {
      title: "Grok 4.1 Fast Non-Reasoning",
      model: "grok-4-1-fast-non-reasoning",
      contextLength: 2_000_000,
    },
    icon: "xAI.png",
    providerOptions: ["xAI"],
    isOpenSource: false,
  },
  grok4: {
    title: "Grok 4",
    description:
      "xAI最新のフラッグシップモデル。自然言語・数学・推論で優れたパフォーマンスを提供します。",
    refUrl: "https://docs.x.ai/docs/models/grok-4",
    params: {
      title: "Grok 4",
      model: "grok-4",
      contextLength: 256_000,
    },
    icon: "xAI.png",
    providerOptions: ["xAI"],
    isOpenSource: false,
  },
  grok3: {
    title: "Grok 3",
    description:
      "データ抽出、コーディング、テキスト要約などのエンタープライズユースケースに優れています",
    refUrl: "https://docs.x.ai/docs/models/grok-3",
    params: {
      title: "Grok 3",
      model: "grok-3",
      contextLength: 131_072,
    },
    icon: "xAI.png",
    providerOptions: ["xAI"],
    isOpenSource: false,
  },
  grok3Mini: {
    title: "Grok 3 Mini",
    description:
      "応答前に考える軽量モデル。高速で賢く、深いドメイン知識を必要としない論理ベースのタスクに最適です。",
    refUrl: "https://docs.x.ai/docs/models/grok-3-mini",
    params: {
      title: "Grok 3 Mini",
      model: "grok-3-mini",
      contextLength: 131_072,
    },
    icon: "xAI.png",
    providerOptions: ["xAI"],
    isOpenSource: false,
  },
  gpt41: {
    title: "GPT-4.1",
    description:
      "1Mトークンのコンテキストウィンドウを備えた、OpenAI現在のフラッグシップモデルです。",
    params: {
      model: "gpt-4.1",
      contextLength: 1_047_576,
      title: "GPT-4.1",
    },
    providerOptions: ["openai"],
    icon: "openai.png",
    isOpenSource: false,
  },
  gpt41Mini: {
    title: "GPT-4.1 Mini",
    description:
      "1Mコンテキストウィンドウを備えた低コストなGPT-4.1バリアントです。",
    params: {
      model: "gpt-4.1-mini",
      contextLength: 1_047_576,
      title: "GPT-4.1 Mini",
    },
    providerOptions: ["openai"],
    icon: "openai.png",
    isOpenSource: false,
  },
  gpt5Mini: {
    title: "GPT-5 Mini",
    description: "推論能力を備えた小型のGPT-5バリアントです。",
    params: {
      model: "gpt-5-mini",
      contextLength: 400_000,
      title: "GPT-5 Mini",
    },
    providerOptions: ["openai"],
    icon: "openai.png",
    isOpenSource: false,
  },
  gpt5_2: {
    title: "GPT-5.2",
    description: "高度な推論を備えたOpenAIの最新世代モデルです。",
    params: {
      model: "gpt-5.2",
      contextLength: 400_000,
      title: "GPT-5.2",
    },
    providerOptions: ["openai"],
    icon: "openai.png",
    isOpenSource: false,
  },
  gpt5_4Pro: {
    title: "GPT-5.4 Pro",
    description:
      "より正確な応答のために計算量を増やした、OpenAIで最もスマートなモデルです。",
    params: {
      model: "gpt-5.4-pro",
      contextLength: 1_050_000,
      completionOptions: { maxTokens: 128_000 },
      title: "GPT-5.4 Pro",
    },
    providerOptions: ["openai"],
    icon: "openai.png",
    isOpenSource: false,
  },
  gpt5_4: {
    title: "GPT-5.4",
    description:
      "1Mコンテキストウィンドウを備えたOpenAIの高インテリジェンス・フラッグシップモデルです。",
    params: {
      model: "gpt-5.4",
      contextLength: 1_050_000,
      completionOptions: { maxTokens: 128_000 },
      title: "GPT-5.4",
    },
    providerOptions: ["openai"],
    icon: "openai.png",
    isOpenSource: false,
  },
  gpt5_4Mini: {
    title: "GPT-5.4 Mini",
    description:
      "コーディング、コンピュータ使用、大量ワークロードに最適な、OpenAIで最も強力なminiモデルです。",
    params: {
      model: "gpt-5.4-mini",
      contextLength: 400_000,
      completionOptions: { maxTokens: 128_000 },
      title: "GPT-5.4 Mini",
    },
    providerOptions: ["openai"],
    icon: "openai.png",
    isOpenSource: false,
  },
  codexMini: {
    title: "Codex Mini",
    description:
      "プログラミングタスクに最適化された、OpenAIのコード特化型推論モデルです。",
    params: {
      model: "codex-mini-latest",
      contextLength: 200_000,
      title: "Codex Mini",
    },
    providerOptions: ["openai"],
    icon: "openai.png",
    isOpenSource: false,
  },
  o3: {
    title: "o3",
    description: "複雑タスク向けのOpenAI完全版o3推論モデルです。",
    params: {
      model: "o3",
      contextLength: 200_000,
      title: "o3",
    },
    providerOptions: ["openai"],
    icon: "openai.png",
    isOpenSource: false,
  },
  o4Mini: {
    title: "o4 Mini",
    description: "コンパクトで効率的な、OpenAI最新のoシリーズ推論モデルです。",
    params: {
      model: "o4-mini",
      contextLength: 200_000,
      title: "o4 Mini",
    },
    providerOptions: ["openai"],
    icon: "openai.png",
    isOpenSource: false,
  },
  gemini25Flash: {
    title: "Gemini 2.5 Flash",
    description:
      "推論と1Mコンテキストを備えた、Googleの高速・トークン効率良いモデルです。",
    params: {
      title: "Gemini 2.5 Flash",
      model: "gemini-2.5-flash",
      contextLength: 1_048_576,
      apiKey: "<API_KEY>",
    },
    icon: "gemini.png",
    providerOptions: ["gemini"],
    isOpenSource: false,
  },
  gemini25FlashLite: {
    title: "Gemini 2.5 Flash Lite",
    description: "低遅延タスクに最適化された軽量Geminiモデルです。",
    params: {
      title: "Gemini 2.5 Flash Lite",
      model: "gemini-2.5-flash-lite",
      contextLength: 1_048_576,
      apiKey: "<API_KEY>",
    },
    icon: "gemini.png",
    providerOptions: ["gemini"],
    isOpenSource: false,
  },
  gemini3FlashPreview: {
    title: "Gemini 3 Flash",
    description:
      "エージェント型ワークフローとコーディング向けの高速思考モデルです。",
    params: {
      title: "Gemini 3 Flash",
      model: "gemini-3-flash-preview",
      contextLength: 1_048_576,
      apiKey: "<API_KEY>",
    },
    icon: "gemini.png",
    providerOptions: ["gemini"],
    isOpenSource: false,
  },
  gemini31FlashLitePreview: {
    title: "Gemini 3.1 Flash Lite",
    description: "大量タスクに最適化されたコスト効率の良いモデルです。",
    params: {
      title: "Gemini 3.1 Flash Lite",
      model: "gemini-3.1-flash-lite-preview",
      contextLength: 1_048_576,
      apiKey: "<API_KEY>",
    },
    icon: "gemini.png",
    providerOptions: ["gemini"],
    isOpenSource: false,
  },
  devstralSmall: {
    title: "Devstral Small",
    description: "開発タスク向けのMistral小型コード特化モデルです。",
    params: {
      title: "Devstral Small",
      model: "devstral-small-2505",
      contextLength: 128_000,
    },
    icon: "mistral.png",
    providerOptions: ["mistral"],
    isOpenSource: false,
  },
  devstralMedium: {
    title: "Devstral Medium",
    description: "長いコンテキストを備えた、Mistral中型コード特化モデルです。",
    params: {
      title: "Devstral Medium",
      model: "devstral-medium-latest",
      contextLength: 262_144,
    },
    icon: "mistral.png",
    providerOptions: ["mistral"],
    isOpenSource: false,
  },
  magistralMedium: {
    title: "Magistral Medium",
    description:
      "複雑なステップバイステップタスク向けのMistral推論モデルです。",
    params: {
      title: "Magistral Medium",
      model: "magistral-medium-latest",
      contextLength: 128_000,
    },
    icon: "mistral.png",
    providerOptions: ["mistral"],
    isOpenSource: false,
  },
  ministral8b: {
    title: "Ministral 8B",
    description: "能力と効率のバランスが取れたMistral小型モデルです。",
    params: {
      title: "Ministral 8B",
      model: "ministral-8b-latest",
      contextLength: 128_000,
    },
    icon: "mistral.png",
    providerOptions: ["mistral"],
    isOpenSource: false,
  },
  grok4Fast: {
    title: "Grok 4 Fast",
    description: "2Mコンテキストウィンドウを備えたxAI高速Grok 4モデルです。",
    params: {
      title: "Grok 4 Fast",
      model: "grok-4-fast",
      contextLength: 2_000_000,
    },
    icon: "xAI.png",
    providerOptions: ["xAI"],
    isOpenSource: false,
  },
  grok41Fast: {
    title: "Grok 4.1 Fast",
    description:
      "2Mコンテキストウィンドウを備えた、xAIのアップグレード済み高速モデルです。",
    params: {
      title: "Grok 4.1 Fast",
      model: "grok-4-1-fast",
      contextLength: 2_000_000,
    },
    icon: "xAI.png",
    providerOptions: ["xAI"],
    isOpenSource: false,
  },
  grok3Fast: {
    title: "Grok 3 Fast",
    description: "効率的な推論向けのGrok 3の高速バリアントです。",
    params: {
      title: "Grok 3 Fast",
      model: "grok-3-fast",
      contextLength: 131_072,
    },
    icon: "xAI.png",
    providerOptions: ["xAI"],
    isOpenSource: false,
  },
  gemma2_2b: {
    title: "Gemma 2 2b IT",
    description:
      "質問応答、要約、推論などのタスク向けに設計された、Google開発のGemma 2 IT指示チューニング言語モデルです。",
    params: {
      title: "Gemma 2 2b IT",
      model: "gemma2-2b-it",
      contextLength: 4000,
    },
    isOpenSource: true,
  },
  gemma2_9b: {
    title: "Gemma 2 9b IT",
    description:
      "質問応答、要約、推論などのタスク向けに設計された、Google開発のGemma 2 IT指示チューニング言語モデルです。",
    params: {
      title: "Gemma 2 9b IT",
      model: "gemma2-9b-it",
      contextLength: 8000,
    },
    isOpenSource: true,
  },
  gemma4: {
    title: "Gemma 4",
    description:
      "Gemma 4はGoogleのマルチモーダルオープンモデルで、テキスト・画像・ツール使用と最大128kコンテキストに対応しています。",
    params: {
      title: "Gemma 4",
      model: "gemma4",
      contextLength: 128_000,
    },
    icon: "gemini.png",
    providerOptions: ["ollama"],
    isOpenSource: true,
  },
  phi3mini: {
    title: "Microsoft Phi 3 mini",
    description:
      "Phi 3 MiniはMicrosoftが開発した38億パラメータの言語モデルです。",
    params: {
      title: "Microsoft Phi 3 mini",
      model: "phi-3-mini",
      contextLength: 4000,
    },
    isOpenSource: true,
  },
  phi3medium: {
    title: "Microsoft Phi 3 medium",
    description:
      "Phi 3 MediumはMicrosoftが開発した140億パラメータの言語モデルです。",
    params: {
      title: "Microsoft Phi 3 medium",
      model: "phi-3-medium",
      contextLength: 128_000,
    },
    isOpenSource: true,
  },
  olmo7b: {
    title: "OLMo 7b",
    description:
      "OLMo 7B Instruct HFはAllen Institute for AIによる70億パラメータの言語モデルで、質問応答タスク向けにファインチューニングされています。",
    params: {
      title: "OLMo 7b",
      model: "olmo-7b",
      contextLength: 2000,
    },
    isOpenSource: true,
  },
  QwenQwQ_32b_preview: {
    title: "Qwen QwQ 32b Preview",
    description:
      "QwQ-32B-PreviewはAIの推論能力向上に焦点を当てたQwen最新の実験的研究モデルです。",
    params: {
      title: "Qwen QwQ 32b Preview",
      model: "Qwen/QwQ-32B-Preview",
      contextLength: 32_000,
    },
    icon: "qwen.png",
    providerOptions: ["siliconflow"],
    isOpenSource: true,
  },
  Qwen25Coder_32b: {
    title: "Qwen 2.5 Coder 32b",
    description:
      "Qwen 2.5は最適化されたトランスフォーマーアーキテクチャを使用する自己回帰型言語モデルです。",
    params: {
      title: "Qwen 2.5 Coder 32b",
      model: "Qwen/Qwen2.5-Coder-32B-Instruct",
      contextLength: 128_000,
    },
    icon: "qwen.png",
    providerOptions: ["siliconflow"],
    isOpenSource: true,
  },
  Hunyuan_a52b: {
    title: "Hunyuan A52B",
    description:
      "Hunyuan-Largeは業界最大のオープンソースTransformerアーキテクチャMoEモデルです。",
    params: {
      title: "Hunyuan A52B",
      model: "Tencent/Hunyuan-A52B-Instruct",
      contextLength: 32_000,
    },
    icon: "hunyuan.png",
    providerOptions: ["siliconflow"],
    isOpenSource: true,
  },
  Llama31Nemotron_70b: {
    title: "Llama Nemotron 70B Instruct",
    description:
      "Llama-3.1-Nemotron-70B-InstructはNVIDIAがカスタマイズした大規模言語モデルで、ユーザーのクエリに対するLLM生成応答の有用性向上を目的としています。",
    params: {
      title: "Llama Nemotron 70B Instruct",
      model: "nvidia/Llama-3.1-Nemotron-70B-Instruct",
      contextLength: 32_000,
    },
    icon: "nvidia.png",
    providerOptions: ["siliconflow"],
    isOpenSource: true,
  },
  llama4Maverick: {
    title: "Llama 4 Maverick Instruct",
    description: "Meta製の、会話向けにファインチューニングされたモデル",
    params: {
      title: "Llama 4 Maverick Instruct",
      model: "Llama-4-Maverick-17B-128E-Instruct",
      contextLength: 128_000,
    },
    icon: "meta.png",
    providerOptions: ["sambanova"],
    isOpenSource: true,
  },
  llama3370BInstruct: {
    title: "Llama 3.3 70B Instruct",
    description: "Meta製の、会話向けにファインチューニングされたモデル",
    params: {
      title: "Llama 3.3 70B instruct",
      model: "Meta-Llama-3.3-70B-Instruct",
      contextLength: 128_000,
    },
    icon: "meta.png",
    providerOptions: ["sambanova"],
    isOpenSource: true,
  },
  llama33Swallow70BInstruct: {
    title: "Llama 3.3 Swallow 70B Instruct",
    description: "東京工業大学製の、会話向けにファインチューニングされたモデル",
    params: {
      title: "Llama 3.3 70B instruct",
      model: "Llama-3.3-Swallow-70B-Instruct-v0.4",
      contextLength: 128_000,
    },
    icon: "meta.png",
    providerOptions: ["sambanova"],
    isOpenSource: true,
  },
  llama318BInstruct: {
    title: "Llama3.1 8B",
    description: "Meta製の、会話向けにファインチューニングされたモデル",
    refUrl: "",
    params: {
      title: "Llama 3.1 8B Instruct",
      model: "Meta-Llama-3.1-8B-Instruct",
      contextLength: 16_000,
    },
    icon: "meta.png",
    providerOptions: ["sambanova"],
    isOpenSource: true,
  },
  deepseekR1DistillLlama70B: {
    title: "DeepSeek R1 Distill Llama 70B",
    description: "DeepSeek R1から蒸留したLlama 3.1 70Bモデル",
    params: {
      title: "DeepSeek R1 Distill Llama 70B",
      model: "DeepSeek-R1-Distill-Llama-70B",
      contextLength: 32_000,
    },
    icon: "deepseek.png",
    providerOptions: ["ovhcloud", "sambanova"],
    isOpenSource: true,
  },
  deepseekR1: {
    title: "DeepSeek R1",
    description: "DeepSeekのDeepSeek R1推論モデル",
    params: {
      title: "DeepSeek R1",
      model: "DeepSeek-R1",
      contextLength: 32_000,
    },
    icon: "deepseek.png",
    providerOptions: ["sambanova"],
    isOpenSource: true,
  },
  deepseekV3: {
    title: "DeepSeek V3",
    description: "DeepSeekのDeepSeek V3推論モデル",
    params: {
      title: "DeepSeek V3",
      model: "DeepSeek-V3-0324",
      contextLength: 8192,
    },
    icon: "deepseek.png",
    providerOptions: ["sambanova"],
    isOpenSource: true,
  },
  deepseekV31: {
    title: "DeepSeek V3.1",
    description: "DeepSeekのDeepSeek V3.1推論モデル",
    params: {
      title: "DeepSeek V3.1",
      model: "DeepSeek-V3.1",
      contextLength: 32_000,
    },
    icon: "deepseek.png",
    providerOptions: ["sambanova"],
    isOpenSource: true,
  },
  qwen332B: {
    title: "Qwen 3 32B",
    description: "AlibabaのQwen 3 32Bモデル",
    params: {
      title: "Qwen 3 32B",
      model: "qwen3-32b",
      contextLength: 32768,
    },
    icon: "qwen.png",
    providerOptions: ["sambanova", "ovhcloud"],
    isOpenSource: true,
  },
  gptOss120b: {
    title: "GPT OSS 120B",
    description: "OpenAIのGPT oss 120b推論モデル",
    params: {
      title: "GPT OSS 120B",
      model: "gpt-oss-120b",
      contextLength: 128_000,
    },
    icon: "openai.png",
    providerOptions: ["sambanova"],
    isOpenSource: true,
  },
  minimaxM27: {
    title: "MiniMax M2.7",
    description:
      "推論とコーディング能力を強化した最新フラッグシップモデル。204Kコンテキストウィンドウ。",
    params: {
      title: "MiniMax M2.7",
      model: "MiniMax-M2.7",
      contextLength: 204_800,
    },
    providerOptions: ["minimax"],
    isOpenSource: false,
  },
  minimaxM27Highspeed: {
    title: "MiniMax M2.7 Highspeed",
    description:
      "低遅延シナリオ向けのM2.7高速バージョン。204Kコンテキストウィンドウ。",
    params: {
      title: "MiniMax M2.7 Highspeed",
      model: "MiniMax-M2.7-highspeed",
      contextLength: 204_800,
    },
    providerOptions: ["minimax"],
    isOpenSource: false,
  },
  minimaxM25: {
    title: "MiniMax M2.5",
    description:
      "最高のパフォーマンスと抜群のコストパフォーマンス。204Kコンテキストウィンドウで複雑な推論、コード生成、マルチステップタスクに優れています。",
    params: {
      title: "MiniMax M2.5",
      model: "MiniMax-M2.5",
      contextLength: 204_800,
    },
    providerOptions: ["minimax"],
    isOpenSource: false,
  },
  minimaxM25Highspeed: {
    title: "MiniMax M2.5 Highspeed",
    description:
      "M2.5と同一の性能で、204Kコンテキストウィンドウの遅延に敏感なタスクをより高速・機敏に処理します。",
    params: {
      title: "MiniMax M2.5 Highspeed",
      model: "MiniMax-M2.5-highspeed",
      contextLength: 204_800,
    },
    providerOptions: ["minimax"],
    isOpenSource: false,
  },

  // ClawRouter Models
  clawrouterAuto: {
    title: "ClawRouter Auto",
    description:
      "自動モデル選択 - プロンプトの複雑さに基づき最も低価格で実行可能なモデルへルーティング(78〜96%のコスト削減)",
    params: {
      title: "ClawRouter Auto",
      model: "blockrun/auto",
      contextLength: 128_000,
    },
    icon: "clawrouter.png",
    providerOptions: ["clawrouter"],
    isOpenSource: true,
  },
  clawrouterFree: {
    title: "ClawRouter Free",
    description:
      "無料ティアのモデルルーティング - 利用可能な無料モデルから自動選択",
    params: {
      title: "ClawRouter Free",
      model: "blockrun/free",
      contextLength: 32_000,
    },
    icon: "clawrouter.png",
    providerOptions: ["clawrouter"],
    isOpenSource: true,
  },
  clawrouterEco: {
    title: "ClawRouter Eco",
    description:
      "エコティアのモデルルーティング - 日常タスク向けにコストと能力のバランスを取ります",
    params: {
      title: "ClawRouter Eco",
      model: "blockrun/eco",
      contextLength: 64_000,
    },
    icon: "clawrouter.png",
    providerOptions: ["clawrouter"],
    isOpenSource: true,
  },
  clawrouterPremium: {
    title: "ClawRouter Premium",
    description:
      "プレミアムティア - 重要タスクには最高品質のモデル(Claude Opus、GPT-5.4 Pro)へルーティング",
    params: {
      title: "ClawRouter Premium",
      model: "blockrun/premium",
      contextLength: 200_000,
    },
    icon: "clawrouter.png",
    providerOptions: ["clawrouter"],
    isOpenSource: true,
  },

  AUTODETECT: {
    title: "Autodetect",
    description:
      "サーバーの/modelsエンドポイントを呼び出してモデルリストを自動取得します",
    params: {
      model: "AUTODETECT",
    } as any,
    providerOptions: [],
    isOpenSource: false,
  },

  // CometAPI Models

  // GPT series models via CometAPI
  cometapiGpt5ChatLatest: {
    title: "GPT-5 Chat Latest",
    description:
      "GPT-5 Chat Latest(CometAPI経由)- OpenAIで最も先進的な対話モデル。",
    params: {
      model: "gpt-5-chat-latest",
      contextLength: 400_000,
      title: "GPT-5 Chat Latest",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiGpt5Mini: {
    title: "GPT-5 Mini",
    description:
      "GPT-5 Mini(CometAPI経由)- 効率に最適化されたGPT-5のコンパクトバージョン。",
    params: {
      model: "gpt-5-mini",
      contextLength: 400_000,
      title: "GPT-5 Mini",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiGpt5: {
    title: "GPT-5",
    description:
      "GPT-5(CometAPI経由)- 高度な推論能力を備えたOpenAIのフラッグシップモデル。",
    params: {
      model: "gpt-5",
      contextLength: 200_000,
      title: "GPT-5",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiChatgpt4oLatest: {
    title: "ChatGPT-4o Latest",
    description:
      "ChatGPT-4o Latest(CometAPI経由)- 能力を強化したGPT-4oの最新バージョン。",
    params: {
      model: "chatgpt-4o-latest",
      contextLength: 128_000,
      title: "ChatGPT-4o Latest",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiGpt41: {
    title: "GPT-4.1",
    description: "GPT-4.1(CometAPI経由)- 推論を改善した強化バージョン。",
    params: {
      model: "gpt-4.1",
      contextLength: 100_000,
      title: "GPT-4.1",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiO4Mini: {
    title: "O4 Mini",
    description:
      "O4 Mini(CometAPI経由)- 効率に最適化されたOpenAIの推論モデル。",
    params: {
      model: "o4-mini-2025-04-16",
      contextLength: 200_000,
      title: "O4 Mini",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiO3Pro: {
    title: "O3 Pro",
    description:
      "O3 Pro(CometAPI経由)- 問題解決能力を強化した高度な推論モデル。",
    params: {
      model: "o3-pro-2025-06-10",
      contextLength: 200_000,
      title: "O3 Pro",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },

  // Claude series models via CometAPI
  cometapiClaudeOpus41: {
    title: "Claude Opus 4.1",
    description:
      "Claude Opus 4.1(CometAPI経由)- 高度な推論を備えたAnthropicで最も有能なモデル。",
    params: {
      model: "claude-opus-4-1-20250805",
      contextLength: 200_000,
      title: "Claude Opus 4.1",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiClaudeOpus41Thinking: {
    title: "Claude Opus 4.1 Thinking",
    description:
      "Claude Opus 4.1 Thinking(CometAPI経由)- 思考能力を強化したバージョン。",
    params: {
      model: "claude-opus-4-1-20250805-thinking",
      contextLength: 200_000,
      title: "Claude Opus 4.1 Thinking",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiClaudeSonnet4: {
    title: "Claude Sonnet 4",
    description:
      "Claude Sonnet 4(CometAPI経由)- パフォーマンスと効率のバランスが取れたAnthropicのモデル。",
    params: {
      model: "claude-sonnet-4-20250514",
      contextLength: 200_000,
      title: "Claude Sonnet 4",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiClaudeSonnet4Thinking: {
    title: "Claude Sonnet 4 Thinking",
    description:
      "Claude Sonnet 4 Thinking(CometAPI経由)- 推論能力を強化したバージョン。",
    params: {
      model: "claude-sonnet-4-20250514-thinking",
      contextLength: 200_000,
      title: "Claude Sonnet 4 Thinking",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiClaude37SonnetLatest: {
    title: "Claude 3.7 Sonnet Latest",
    description:
      "Claude 3.7 Sonnet Latest(CometAPI経由)- Claude 3.7 Sonnetの最新バージョン。",
    params: {
      model: "claude-3-7-sonnet-latest",
      contextLength: 200_000,
      title: "Claude 3.7 Sonnet Latest",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiClaude45Sonnet: {
    title: "Claude Sonnet 4.5 Latest",
    description:
      "Claude Sonnet 4.5 Latest(CometAPI経由)- 複雑なエージェントとコーディングのための、Anthropicで最もスマートなモデル。",
    params: {
      model: "claude-sonnet-4-5-20250929",
      contextLength: 200_000,
      title: "Claude Sonnet 4.5 Latest",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiClaude45Haiku: {
    title: "Claude Haiku 4.5 Latest",
    description:
      "Claude Haiku 4.5 Latest(CometAPI経由)- フロンティアに迫る知能を備えたAnthropic最速のモデル。",
    params: {
      model: "claude-haiku-4-5-20251001",
      contextLength: 200_000,
      title: "Claude Haiku 4.5 Latest",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  asksageclaude35Sonnet: {
    title: "Claude 3.5 Sonnet",
    description:
      "Anthropicで最もインテリジェントなモデルですが、Claude 3 Opusよりはるかに低価格です",
    params: {
      model: "claude-35-sonnet",
      contextLength: 200_000,
      title: "Claude 3.5 Sonnet",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "anthropic.png",
    isOpenSource: false,
  },
  asksageclaude35gov: {
    title: "Claude 3.5 Sonnet gov*",
    description: "Anthropicの3.5 Sonnetモデルです。",
    params: {
      model: "aws-bedrock-claude-35-sonnet-gov",
      contextLength: 200_000,
      title: "Claude 3.5 Sonnet gov*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "anthropic.png",
    isOpenSource: false,
  },
  asksageclaude45sonnetgov: {
    title: "Claude Sonnet 4.5 gov*",
    description: "Anthropicの4.5 Sonnetモデルです。",
    params: {
      model: "aws-bedrock-claude-45-sonnet-gov",
      contextLength: 200_000,
      title: "Claude Sonnet 4.5 gov*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "anthropic.png",
    isOpenSource: false,
  },
  asksageclaude45opus: {
    title: "Claude Opus 4.5*",
    description: "Claude Opus 4.5",
    params: {
      model: "google-claude-45-opus",
      contextLength: 200_000,
      title: "Claude Opus 4.5*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "anthropic.png",
    isOpenSource: false,
  },
  asksageclaude45haiku: {
    title: "Claude Haiku 4.5*",
    description: "Claude Haiku 4.5",
    params: {
      model: "google-claude-45-haiku",
      contextLength: 200_000,
      title: "Claude Haiku 4.5*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "anthropic.png",
    isOpenSource: false,
  },
  asksagegpt51: {
    title: "GPT-5.1*",
    description: "OpenAIのGPT-5.1モデル",
    params: {
      model: "gpt-5.1",
      contextLength: 400_000,
      maxTokens: 200_000,
      title: "GPT-5.1*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false,
  },
  asksagegpt52: {
    title: "GPT-5.2*",
    description: "OpenAIのGPT-5.2モデル",
    params: {
      model: "gpt-5.2",
      contextLength: 400_000,
      maxTokens: 200_000,
      title: "GPT-5.2*",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false,
  },
  asksagegpt03mini: {
    title: "GPT-o3-mini",
    description: "Azure OpenAIのGPT o3-miniモデルです。",
    params: {
      model: "gpt-o3-mini",
      contextLength: 200_000,
      maxTokens: 100_000,
      title: "GPT-o3-mini",
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "openai.png",
    isOpenSource: false,
  },
  asksagegroqllama4scout: {
    title: "Llama 4 Scout",
    description: "Llama-4 ScoutはGroqがカスタマイズした大規模言語モデルです。",
    params: {
      title: "Llama 4 Scout",
      model: "groq-llama4-scout",
      contextLength: 128_000,
      apiKey: "",
    },
    providerOptions: ["askSage"],
    icon: "groq.png",
    isOpenSource: true,
  },

  // Gemini series models via CometAPI
  cometapiGemini25Pro: {
    title: "Gemini 2.5 Pro",
    description:
      "Gemini 2.5 Pro(CometAPI経由)- 能力を強化したGoogleの高度なマルチモーダルモデル。",
    params: {
      model: "gemini-2.5-pro",
      contextLength: 1_000_000,
      title: "Gemini 2.5 Pro",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiGemini25Flash: {
    title: "Gemini 2.5 Flash",
    description:
      "Gemini 2.5 Flash(CometAPI経由)- 速度と効率に最適化されています。",
    params: {
      model: "gemini-2.5-flash",
      contextLength: 1_000_000,
      title: "Gemini 2.5 Flash",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiGemini25FlashLite: {
    title: "Gemini 2.5 Flash Lite",
    description:
      "Gemini 2.5 Flash Lite(CometAPI経由)- より高速な応答向けの軽量バージョン。",
    params: {
      model: "gemini-2.5-flash-lite",
      contextLength: 8_000,
      title: "Gemini 2.5 Flash Lite",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },

  // Grok series models via CometAPI
  cometapiGrok40709: {
    title: "Grok 4",
    description:
      "Grok 4(CometAPI経由)- リアルタイム情報アクセスを備えたxAIの先進モデル。",
    params: {
      model: "grok-4-0709",
      contextLength: 256_000,
      title: "Grok 4",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiGrok3: {
    title: "Grok 3",
    description: "Grok 3(CometAPI経由)- xAIのパワフルな推論モデル。",
    params: {
      model: "grok-3",
      contextLength: 128_000,
      title: "Grok 3",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiGrok3Mini: {
    title: "Grok 3 Mini",
    description: "Grok 3 Mini(CometAPI経由)- Grok 3の効率的バージョン。",
    params: {
      model: "grok-3-mini",
      contextLength: 128_000,
      title: "Grok 3 Mini",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },

  // DeepSeek series models via CometAPI (additional)
  cometapiDeepseekV31: {
    title: "DeepSeek V3.1",
    description: "DeepSeek V3.1(CometAPI経由)- 性能を改善した強化バージョン。",
    params: {
      model: "deepseek-v3.1",
      contextLength: 128_000,
      title: "DeepSeek V3.1",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiDeepseekR10528: {
    title: "DeepSeek R1",
    description:
      "DeepSeek R1(CometAPI経由)- 問題解決能力を強化した推論モデル。",
    params: {
      model: "deepseek-r1-0528",
      contextLength: 64_000,
      title: "DeepSeek R1",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiDeepseekChat: {
    title: "DeepSeek Chat",
    description:
      "DeepSeek Chat(CometAPI経由)- 対話AIタスクに最適化されています。",
    params: {
      model: "deepseek-chat",
      contextLength: 64_000,
      title: "DeepSeek Chat",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiDeepseekReasoner: {
    title: "DeepSeek Reasoner",
    description:
      "DeepSeek Reasoner(CometAPI経由)- 複雑な推論タスク向けの専門モデル。",
    params: {
      model: "deepseek-reasoner",
      contextLength: 64_000,
      title: "DeepSeek Reasoner",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },

  // Qwen series models via CometAPI
  cometapiQwen330BA3B: {
    title: "Qwen 3 30B A3B",
    description:
      "Qwen 3 30B A3B(CometAPI経由)- 30Bパラメータを備えたAlibabaの先進言語モデル。",
    params: {
      model: "qwen3-30b-a3b",
      contextLength: 128_000,
      title: "Qwen 3 30B A3B",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },
  cometapiQwen3CoderPlus: {
    title: "Qwen 3 Coder Plus",
    description:
      "Qwen 3 Coder Plus(CometAPI経由)- Alibabaのコーディング特化モデル。",
    params: {
      model: "qwen3-coder-plus-2025-07-22",
      contextLength: 262_000,
      title: "Qwen 3 Coder Plus",
      apiKey: "",
    },
    providerOptions: ["cometapi"],
    icon: "cometapi.png",
    isOpenSource: false,
  },

  // Xiaomi Mimo models
  mimoV2Flash: {
    title: "mimo-v2-flash",
    description: "Xiaomiの高速かつ効率的な言語モデル",
    refUrl: "https://platform.xiaomimimo.com/",
    params: {
      title: "mimo-v2-flash",
      model: "mimo-v2-flash",
      contextLength: 128_000,
      apiKey: "",
    },
    providerOptions: ["mimo"],
    icon: "mimo.png",
    isOpenSource: false,
  },

  // Inception Labs models
  mercury2: {
    title: "Mercury 2",
    description:
      "Inception Labsで最速の推論LLM。128kコンテキスト、ツール呼び出し、構造化出力に対応しています。",
    refUrl: "https://docs.inceptionlabs.ai/",
    params: {
      title: "Mercury 2",
      model: "mercury-2",
      contextLength: 128_000,
    },
    providerOptions: ["inception"],
    icon: "inception.png",
    isOpenSource: false,
  },
};
