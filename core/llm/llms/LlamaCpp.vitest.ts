// File name: LlamaCpp.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { describe, expect, test } from "vitest";
import LlamaCpp from "./LlamaCpp.js";

function buildBody(overrides: Record<string, unknown> = {}) {
  return {
    model: "qwen3-8b",
    messages: [{ role: "user" as const, content: "hi" }],
    stream: true,
    ...overrides,
  };
}

describe("LlamaCpp modifyChatBody", () => {
  test("llama.cpp拡張サンプラーパラメータをbodyへ注入する", () => {
    const llm = new LlamaCpp({
      model: "qwen3-8b",
      completionOptions: {
        model: "qwen3-8b",
        minP: 0.1,
        topK: 40,
        mirostat: 2,
      },
    });
    const body: any = (llm as any).modifyChatBody(buildBody());

    expect(body.min_p).toBe(0.1);
    expect(body.top_k).toBe(40);
    expect(body.mirostat).toBe(2);
  });

  test("未設定のサンプラーパラメータはbodyに含めない", () => {
    const llm = new LlamaCpp({ model: "qwen3-8b" });
    const body: any = (llm as any).modifyChatBody(buildBody());

    expect(body).not.toHaveProperty("min_p");
    expect(body).not.toHaveProperty("top_k");
    expect(body).not.toHaveProperty("mirostat");
  });

  test("reasoning_effortがあればthinkingを明示的に有効化する", () => {
    const llm = new LlamaCpp({ model: "qwen3-8b" });
    const body: any = (llm as any).modifyChatBody(
      buildBody({ reasoning_effort: "medium" }),
    );

    expect(body.chat_template_kwargs).toEqual({
      enable_thinking: true,
      reasoning_effort: "medium",
    });
  });

  test("reasoning_effortがなければthinkingを明示的に無効化する", () => {
    const llm = new LlamaCpp({ model: "qwen3-8b" });
    const body: any = (llm as any).modifyChatBody(buildBody());

    expect(body.chat_template_kwargs).toEqual({ enable_thinking: false });
  });

  test("既定apiBaseはllama-serverのOpenAI互換エンドポイント", () => {
    const llm = new LlamaCpp({ model: "qwen3-8b" });
    expect(llm.apiBase).toBe("http://127.0.0.1:8080/v1/");
  });
});
