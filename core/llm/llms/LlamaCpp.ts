// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ChatCompletionCreateParams } from "openai/resources/index";
import type { LLMOptions } from "../../index.js";
import OpenAI from "./OpenAI.js";

/**
 * llama-serverのOpenAI互換エンドポイントは /v1/chat/completionsにおいて、
 * OpenAI仕様外のサンプラーパラメータ(min_p, top_k, mirostat等)も受理する。
 * koboldcppなどの派生実装も同様の拡張を持つ。
 */
type ChatCompletionCreateParamsWithSamplers = ChatCompletionCreateParams & {
  min_p?: number;
  top_k?: number;
  mirostat?: number;
  chat_template_kwargs?: {
    enable_thinking: boolean;
    reasoning_effort?: ChatCompletionCreateParams["reasoning_effort"];
  };
};

class LlamaCpp extends OpenAI {
  static providerName = "llama.cpp";
  static defaultOptions: Partial<LLMOptions> = {
    apiBase: "http://127.0.0.1:8080/v1/",
  };

  protected modifyChatBody(
    body: ChatCompletionCreateParams,
  ): ChatCompletionCreateParams {
    body = super.modifyChatBody(body);

    const withSamplers: ChatCompletionCreateParamsWithSamplers = { ...body };
    const { minP, topK, mirostat } = this.completionOptions;
    if (minP !== undefined) {
      withSamplers.min_p = minP;
    }
    if (topK !== undefined) {
      withSamplers.top_k = topK;
    }
    if (mirostat !== undefined) {
      withSamplers.mirostat = mirostat;
    }

    // Qwen3/gemma等はchat templateのthinking既定値がモデルにより異なるため、
    // reasoning_effortの有無に応じて明示的に切替する（llama.cpp固有の拡張）。
    withSamplers.chat_template_kwargs = {
      enable_thinking: body.reasoning_effort !== undefined,
      ...(body.reasoning_effort !== undefined && {
        reasoning_effort: body.reasoning_effort,
      }),
    };
    return withSamplers;
  }
}

export default LlamaCpp;
