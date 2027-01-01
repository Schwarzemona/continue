// File name: transformersJsEmbeddingsProvider.js
// © 2026 Schwarzemona All rights reserved.
// Stub for core's TransformersJsEmbeddingsProvider in the CLI bundle.
//
// The real provider dynamically imports the vendored transformers.js, which
// pulls onnxruntime-node / sharp / @huggingface/tokenizers native deps that
// cannot be bundled and are not shipped with the CLI. The CLI does not
// support the transformers.js embed provider (the Codebase tool reports it
// as an explicit error and asks for an openai / llama.cpp / gemini embed
// model instead), so the bundle replaces the provider with this stub.
// Construction must not throw: core's DocsService instantiates it as a
// static default. Only embed() fails, with a message that says the search
// was not executed.
export class TransformersJsEmbeddingsProvider {
  static providerName = "transformers.js";
  static maxGroupSize = 1;
  static model = "all-MiniLM-L6-v2";
  static defaultOptions = { model: "all-MiniLM-L6-v2" };

  constructor() {
    this.model = TransformersJsEmbeddingsProvider.model;
    this.title = "Transformers.js (Built-In)";
    this.providerName = TransformersJsEmbeddingsProvider.providerName;
    this.maxEmbeddingChunkSize = 500;
    // Same shape BaseLLM derives, so index identity comparisons against a
    // VSCode-created index behave the same as with the real provider.
    this.embeddingId = `TransformersJsEmbeddingsProvider::${this.model}::${this.maxEmbeddingChunkSize}`;
  }

  async embed() {
    throw new Error(
      "transformers.js の埋め込みは CLI では使えません。config.yaml の models に provider: openai / llama.cpp / gemini などで roles: [embed] のモデルを設定してください。",
    );
  }
}

export default TransformersJsEmbeddingsProvider;
