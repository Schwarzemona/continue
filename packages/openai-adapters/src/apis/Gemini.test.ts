// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { GoogleGenAI } from "@google/genai";
import { describe, expect, it } from "vitest";

import { GeminiApi } from "./Gemini.js";

const api = new GeminiApi({
  provider: "gemini",
  apiKey: "test-key",
});

/** generateContentStream を固定チャンクで返す偽 SDK クライアント */
function fakeGenAI(chunks: unknown[]): GoogleGenAI {
  return {
    models: {
      generateContentStream: async function* () {
        for (const chunk of chunks) {
          yield chunk;
        }
      },
    },
  } as unknown as GoogleGenAI;
}

describe("GeminiApi", () => {
  describe("_convertBody merges consecutive same-role messages", () => {
    it("merges consecutive tool responses into a single user turn", () => {
      const result = api._convertBody(
        {
          model: "gemini-2.5-flash",
          messages: [
            { role: "user", content: "Use the tools" },
            {
              role: "assistant",
              content: null,
              tool_calls: [
                {
                  id: "call_1",
                  type: "function" as const,
                  function: { name: "tool_a", arguments: "{}" },
                },
                {
                  id: "call_2",
                  type: "function" as const,
                  function: { name: "tool_b", arguments: "{}" },
                },
              ],
            },
            {
              role: "tool" as const,
              content: "result_a",
              tool_call_id: "call_1",
            },
            {
              role: "tool" as const,
              content: "result_b",
              tool_call_id: "call_2",
            },
          ],
        },
        false,
        true,
      );

      // Should be: user, model(functionCalls), user(functionResponses merged)
      expect(result.contents).toHaveLength(3);
      expect(result.contents[0].role).toBe("user");
      expect(result.contents[1].role).toBe("model");
      expect(result.contents[2].role).toBe("user");
      // Both function responses merged into one user turn
      expect(result.contents[2].parts).toHaveLength(2);
      expect(result.contents[2].parts[0]).toHaveProperty("functionResponse");
      expect(result.contents[2].parts[1]).toHaveProperty("functionResponse");
    });

    it("merges tool responses with following user message", () => {
      const result = api._convertBody(
        {
          model: "gemini-2.5-flash",
          messages: [
            { role: "user", content: "Use the tool" },
            {
              role: "assistant",
              content: null,
              tool_calls: [
                {
                  id: "call_1",
                  type: "function" as const,
                  function: { name: "tool_a", arguments: "{}" },
                },
              ],
            },
            {
              role: "tool" as const,
              content: "result_a",
              tool_call_id: "call_1",
            },
            { role: "user", content: "Now do something else" },
          ],
        },
        false,
        true,
      );

      // tool response (user) + user message should merge
      expect(result.contents).toHaveLength(3);
      expect(result.contents[2].role).toBe("user");
      expect(result.contents[2].parts).toHaveLength(2);
    });

    it("merges consecutive model messages", () => {
      const result = api._convertBody(
        {
          model: "gemini-2.5-flash",
          messages: [
            { role: "user", content: "Hello" },
            { role: "assistant", content: "First response" },
            { role: "assistant", content: "Second response" },
          ],
        },
        false,
        true,
      );

      // Two assistant messages should merge into one model message
      expect(result.contents).toHaveLength(2);
      expect(result.contents[1].role).toBe("model");
      expect(result.contents[1].parts).toHaveLength(2);
    });

    it("preserves already-alternating messages unchanged", () => {
      const result = api._convertBody(
        {
          model: "gemini-2.5-flash",
          messages: [
            { role: "user", content: "Hello" },
            { role: "assistant", content: "Hi there" },
            { role: "user", content: "How are you?" },
          ],
        },
        false,
        true,
      );

      expect(result.contents).toHaveLength(3);
      expect(result.contents[0].role).toBe("user");
      expect(result.contents[1].role).toBe("model");
      expect(result.contents[2].role).toBe("user");
    });
  });

  describe("_convertBody maps reasoning effort to thinkingConfig", () => {
    const baseBody = {
      model: "gemini-3.1-pro-preview",
      messages: [{ role: "user" as const, content: "Hello" }],
    };

    it("sets thinkingLevel from reasoning_effort", () => {
      const body = { ...baseBody };
      // SDK の union よりフォーク側の強度が広い
      (body as { reasoning_effort?: string }).reasoning_effort = "xhigh";

      const result = api._convertBody(body, false, true);

      expect(result.generationConfig.thinkingConfig).toEqual({
        thinking_summaries: "auto",
        thinkingLevel: "xhigh",
      });
    });

    it("leaves thinkingConfig unset without reasoning_effort", () => {
      const result = api._convertBody(baseBody, false, true);

      expect(result.generationConfig.thinkingConfig).toBeUndefined();
    });
  });

  describe("streamWithGenAI separates thought parts from answer text", () => {
    async function collectDeltas(chunks: unknown[]) {
      const deltas: Record<string, unknown>[] = [];
      for await (const chunk of api.streamWithGenAI(fakeGenAI(chunks), {
        model: "gemini-3.1-pro-preview",
        messages: [{ role: "user", content: "Hello" }],
        stream: true,
      })) {
        const delta = chunk.choices[0]?.delta as Record<string, unknown>;
        if (delta) {
          deltas.push(delta);
        }
      }
      return deltas;
    }

    it("streams thought text as reasoning_content, not content", async () => {
      const deltas = await collectDeltas([
        {
          candidates: [
            {
              content: {
                parts: [{ text: "まず条件を整理する", thought: true }],
              },
            },
          ],
        },
        {
          candidates: [{ content: { parts: [{ text: "回答本文" }] } }],
        },
      ]);

      expect(deltas[0].reasoning_content).toBe("まず条件を整理する");
      expect(deltas[0].content).toBeUndefined();
      expect(deltas[1].content).toBe("回答本文");
      expect(deltas[1].reasoning_content).toBeUndefined();
    });

    it("keeps thought signature alongside thought text", async () => {
      const deltas = await collectDeltas([
        {
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: "熟考",
                    thought: true,
                    thoughtSignature: "sig",
                  },
                ],
              },
            },
          ],
        },
      ]);

      expect(deltas[0].extra_content).toEqual({
        google: { thought_signature: "sig" },
      });
      expect(deltas[1].reasoning_content).toBe("熟考");
    });
  });
});
