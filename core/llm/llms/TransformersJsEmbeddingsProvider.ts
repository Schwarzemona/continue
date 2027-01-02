// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import path from "path";

import type { LLMOptions } from "../../index.js";
import { BaseLLM } from "../../llm/index.js";
// @ts-ignore
// prettier-ignore
import type { PipelineType } from "../../vendor/modules/@huggingface/transformers/src/transformers.js";

// vendored transformers.js の型は解決できない（上の import が @ts-ignore）ため、
// 本ファイルで使う範囲だけを構造型として宣言し、動的 import の境界で受ける
interface FeatureExtractionOutput {
  tolist(): number[][];
}

type FeatureExtractor = (
  input: string[],
  options: { pooling: string; normalize: boolean },
) => Promise<FeatureExtractionOutput>;

interface TransformersModule {
  env: {
    allowLocalModels: boolean;
    allowRemoteModels: boolean;
    localModelPath: string;
  };
  pipeline: (
    task: PipelineType,
    model: string,
    options: { dtype: string },
  ) => Promise<FeatureExtractor>;
}

class EmbeddingsPipeline {
  static task: PipelineType = "feature-extraction";
  static model = "all-MiniLM-L6-v2";
  static instance: FeatureExtractor | null = null;

  static async getInstance(): Promise<FeatureExtractor> {
    if (EmbeddingsPipeline.instance !== null) {
      return EmbeddingsPipeline.instance;
    }
    process.env.ORT_DISABLE_TELEMETRY = "1";
    const { env, pipeline } = (await import(
      // @ts-ignore
      "../../vendor/modules/@huggingface/transformers/src/transformers.js"
    )) as TransformersModule;

    env.allowLocalModels = true;
    env.allowRemoteModels = false;
    env.localModelPath = path.join(
      typeof __dirname === "undefined"
        ? // @ts-ignore
          path.dirname(new URL(import.meta.url).pathname)
        : __dirname,
      "..",
      "models",
    );

    const extractor = await pipeline(
      EmbeddingsPipeline.task,
      EmbeddingsPipeline.model,
      {
        // The bundled model is quantized (onnx/model_quantized.onnx).
        dtype: "q8",
      },
    );
    EmbeddingsPipeline.instance = extractor;
    return extractor;
  }
}

export class TransformersJsEmbeddingsProvider extends BaseLLM {
  static providerName = "transformers.js";
  static maxGroupSize = 1;
  static model = "all-MiniLM-L6-v2";
  static mockVector: number[] = Array.from({ length: 384 }).fill(2) as number[];

  static defaultOptions: Partial<LLMOptions> | undefined = {
    model: TransformersJsEmbeddingsProvider.model,
  };

  constructor() {
    super({
      model: TransformersJsEmbeddingsProvider.model,
      title: "Transformers.js (Built-In)",
    });
  }

  async embed(chunks: string[]): Promise<number[][]> {
    // Workaround to ignore testing issues in Jest
    if (process.env.NODE_ENV === "test") {
      return chunks.map(() => TransformersJsEmbeddingsProvider.mockVector);
    }

    const extractor = await EmbeddingsPipeline.getInstance();

    if (chunks.length === 0) {
      return [];
    }

    const outputs: number[][] = [];
    for (
      let i = 0;
      i < chunks.length;
      i += TransformersJsEmbeddingsProvider.maxGroupSize
    ) {
      const chunkGroup = chunks.slice(
        i,
        i + TransformersJsEmbeddingsProvider.maxGroupSize,
      );
      const output = await extractor(chunkGroup, {
        pooling: "mean",
        normalize: true,
      });
      // To avoid causing the extension host to go unresponsive
      await new Promise((resolve) => setTimeout(resolve, 10));
      outputs.push(...output.tolist());
    }
    return outputs;
  }
}

export default TransformersJsEmbeddingsProvider;
