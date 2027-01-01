// File name: embedModels.test.ts
// © 2026 Schwarzemona All rights reserved.
import type { ModelConfig } from "@continuedev/config-yaml";
import type { ILLM } from "core/index.js";

import {
  clearEmbedModelCache,
  findModelByRole,
  resolveCliEmbedModels,
} from "./embedModels.js";

function model(partial: Partial<ModelConfig>): ModelConfig {
  return {
    name: "model",
    provider: "openai",
    model: "model-id",
    ...partial,
  };
}

function fakeLlm(title: string): ILLM {
  return { title, model: title, contextLength: 8192 } as ILLM;
}

beforeEach(() => {
  clearEmbedModelCache();
});

describe("findModelByRole", () => {
  it("finds the first model with the embed role", () => {
    const embed = model({ name: "embed", roles: ["embed"] });
    expect(
      findModelByRole(
        [model({ name: "chat", roles: ["chat"] }), embed],
        "embed",
      ),
    ).toBe(embed);
  });

  it("does not treat a model without roles as an embed model", () => {
    expect(findModelByRole([model({})], "embed")).toBeUndefined();
    expect(findModelByRole(undefined, "rerank")).toBeUndefined();
    expect(findModelByRole([null, undefined], "embed")).toBeUndefined();
  });
});

describe("resolveCliEmbedModels", () => {
  it("reports unconfigured when no embed model is present", async () => {
    const resolution = await resolveCliEmbedModels(
      [model({ roles: ["chat"] })],
      async () => fakeLlm("unused"),
    );
    expect(resolution.status).toBe("unconfigured");
  });

  it("reports transformers.js as unsupported in the CLI", async () => {
    const resolution = await resolveCliEmbedModels(
      [model({ provider: "transformers.js", roles: ["embed"] })],
      async () => fakeLlm("unused"),
    );
    expect(resolution).toEqual({
      status: "unsupported-provider",
      provider: "transformers.js",
    });
  });

  it("instantiates embed and rerank models by role", async () => {
    const instantiated: string[] = [];
    const resolution = await resolveCliEmbedModels(
      [
        model({ name: "chat", roles: ["chat"] }),
        model({ name: "embed", roles: ["embed"] }),
        model({ name: "rerank", roles: ["rerank"] }),
      ],
      async (config) => {
        instantiated.push(config.name);
        return fakeLlm(config.name);
      },
    );
    expect(instantiated).toEqual(["embed", "rerank"]);
    expect(resolution.status).toBe("ok");
    if (resolution.status === "ok") {
      expect(resolution.embed.title).toBe("embed");
      expect(resolution.rerank?.title).toBe("rerank");
    }
  });

  it("continues without rerank when rerank instantiation fails", async () => {
    const resolution = await resolveCliEmbedModels(
      [
        model({ name: "embed", roles: ["embed"] }),
        model({ name: "rerank", roles: ["rerank"] }),
      ],
      async (config) => {
        if (config.name === "rerank") {
          throw new Error("rerank down");
        }
        return fakeLlm(config.name);
      },
    );
    expect(resolution.status).toBe("ok");
    if (resolution.status === "ok") {
      expect(resolution.rerank).toBeUndefined();
    }
  });

  it("reports instantiation failure for the embed model", async () => {
    const resolution = await resolveCliEmbedModels(
      [
        model({
          name: "embed",
          provider: "unknown-provider",
          roles: ["embed"],
        }),
      ],
      async () => undefined,
    );
    expect(resolution.status).toBe("instantiation-failed");
    if (resolution.status === "instantiation-failed") {
      expect(resolution.message).toContain("unknown-provider");
    }
  });
});

describe("resolveCliEmbedModels global requestOptions", () => {
  it("passes global requestOptions to instantiation", async () => {
    const seen: unknown[] = [];
    const resolution = await resolveCliEmbedModels(
      [model({ name: "embed", roles: ["embed"] })],
      async (config, globalRequestOptions) => {
        seen.push(globalRequestOptions);
        return fakeLlm(config.name);
      },
      { caBundlePath: "/path/to/ca.pem" },
    );
    expect(resolution.status).toBe("ok");
    expect(seen).toEqual([{ caBundlePath: "/path/to/ca.pem" }]);
  });
});
