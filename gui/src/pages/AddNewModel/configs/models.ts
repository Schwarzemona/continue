// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ILLM } from "core";
import type { ModelProviderTags } from "../../../components/modelSelection/utils";
import type { InputDescriptor } from "./providers";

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
};
