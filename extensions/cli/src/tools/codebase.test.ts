// File name: codebase.test.ts
// © 2026 Schwarzemona All rights reserved.
import type { ILLM } from "core/index.js";

import { CliIde } from "../coreBridge/cliIde.js";
import type { EmbedModelResolution } from "../coreBridge/embedModels.js";
import type { CoreToolImpl } from "../coreBridge/toolExtras.js";

import { buildCodebaseTool } from "./codebase.js";

const ide = new CliIde(process.cwd());
const fakeEmbed = {
  title: "embed",
  model: "embed",
  contextLength: 8192,
  embeddingId: "OpenAI::embed::512",
} as ILLM;

function okResolution(): Promise<EmbedModelResolution> {
  return Promise.resolve({ status: "ok", embed: fakeEmbed });
}

describe("Codebase tool", () => {
  it("is readonly and built-in with a query parameter", () => {
    const tool = buildCodebaseTool({ ide });
    expect(tool.name).toBe("Codebase");
    expect(tool.readonly).toBe(true);
    expect(tool.isBuiltIn).toBe(true);
    expect(tool.parameters.required).toEqual(["query"]);
  });

  it("returns an explicit configuration error when embed is unconfigured", async () => {
    const tool = buildCodebaseTool({
      ide,
      resolveEmbedModels: async () => ({ status: "unconfigured" }),
      ensureIndex: async () => {
        throw new Error("must not be called");
      },
    });
    const output = await tool.run({ query: "authentication" });
    expect(output).toContain("実行されていません");
    expect(output).toContain("roles: [embed]");
    expect(output).toContain("存在しない");
    expect(output).not.toContain("関連ファイルが見つかりませんでした");
  });

  it("returns an explicit error for the VSCode-only transformers.js provider", async () => {
    const tool = buildCodebaseTool({
      ide,
      resolveEmbedModels: async () => ({
        status: "unsupported-provider",
        provider: "transformers.js",
      }),
    });
    const output = await tool.run({ query: "authentication" });
    expect(output).toContain("transformers.js");
    expect(output).toContain("CLI では使えません");
    expect(output).not.toContain("関連ファイルが見つかりませんでした");
  });

  it("returns an explicit error when index creation fails", async () => {
    const tool = buildCodebaseTool({
      ide,
      resolveEmbedModels: okResolution,
      ensureIndex: async () => {
        throw new Error("sqlite3 bindings missing");
      },
      loadImpl: async () => {
        throw new Error("must not be called");
      },
    });
    const output = await tool.run({ query: "authentication" });
    expect(output).toContain("索引の作成・更新に失敗");
    expect(output).toContain("sqlite3 bindings missing");
    expect(output).not.toContain("関連ファイルが見つかりませんでした");
  });

  it("ensures the index, then runs the core impl with embed/rerank models", async () => {
    const calls: string[] = [];
    const impl: CoreToolImpl = async (args, extras) => {
      calls.push("impl");
      expect(args.query).toBe("authentication");
      expect(extras.config.selectedModelByRole.embed).toBe(fakeEmbed);
      // retrieval の取得件数計算に使うため 0 ではないこと
      expect(extras.llm.contextLength).toBeGreaterThan(0);
      return [
        {
          name: "検索結果",
          description: "コードベース検索の結果",
          content: "src/auth.ts",
        },
      ];
    };
    const tool = buildCodebaseTool({
      ide,
      resolveEmbedModels: okResolution,
      ensureIndex: async (params) => {
        calls.push("ensureIndex");
        expect(params.embed).toBe(fakeEmbed);
      },
      loadImpl: async () => impl,
    });
    const output = await tool.run({ query: "authentication" });
    expect(calls).toEqual(["ensureIndex", "impl"]);
    expect(output).toBe("[検索結果]\nsrc/auth.ts");
  });

  it("rejects an empty query without resolving models", async () => {
    const tool = buildCodebaseTool({
      ide,
      resolveEmbedModels: async () => {
        throw new Error("must not be called");
      },
    });
    const output = await tool.run({ query: "  " });
    expect(output).toContain("query が空");
  });
});
