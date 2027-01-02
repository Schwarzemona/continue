// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ModelConfig } from "@continuedev/config-yaml";
import * as dotenv from "dotenv";
import { vi } from "vitest";
import type { OpenAIApi } from "../apis/OpenAI.js";
import { constructLlmApi } from "../index.js";
import { getLlmApi, testChat, testEmbed } from "./util.js";

dotenv.config();

export interface TestConfigOptions {
  skipTools: boolean;
  expectUsage?: boolean;
  skipSystemMessage?: boolean;
}

function testConfig(_config: ModelConfig & { options?: TestConfigOptions }) {
  const { options, ...config } = _config;
  const model = config.model;
  const api = getLlmApi({
    provider: config.provider as any,
    apiKey: config.apiKey,
    apiBase: config.apiBase,
    env: config.env,
  });

  if (
    ["chat", "summarize", "edit", "apply"].some(
      (role) => config.roles?.includes(role as any) === true,
    )
  ) {
    testChat(api, model, options);
  }

  if (config.roles?.includes("embed") === true) {
    testEmbed(api, model);
  }
}

const TESTS: Omit<ModelConfig & { options?: TestConfigOptions }, "name">[] = [
  {
    provider: "openai",
    model: "gpt-4o",
    apiKey: process.env.OPENAI_API_KEY!,
    roles: ["chat"],
    options: {
      skipTools: false,
      expectUsage: true,
    },
  },
  {
    provider: "openai",
    model: "gpt-4o-mini",
    apiKey: process.env.OPENAI_API_KEY!,
    roles: ["chat"],
    options: {
      skipTools: false,
      expectUsage: true,
    },
  },
  {
    provider: "anthropic",
    model: "claude-haiku-4-5",
    apiKey: process.env.ANTHROPIC_API_KEY!,
    roles: ["chat"],
    options: {
      skipTools: false,
      expectUsage: true,
    },
  },
  {
    provider: "gemini",
    model: "gemini-2.5-pro",
    apiKey: process.env.GEMINI_API_KEY!,
    roles: ["chat"],
    options: {
      skipTools: false,
      expectUsage: true,
    },
  },
  {
    provider: "gemini",
    model: "gemini-2.5-flash",
    apiKey: process.env.GEMINI_API_KEY!,
    roles: ["chat"],
    options: {
      skipTools: false,
      expectUsage: true,
    },
  },
  {
    provider: "openai",
    model: "text-embedding-3-small",
    apiKey: process.env.OPENAI_API_KEY!,
    roles: ["embed"],
  },
];

if (process.env.IGNORE_API_KEY_TESTS === "true") {
  test("Skipping API key tests", () => {
    console.log("Skipping API key tests due to IGNORE_API_KEY_TESTS being set");
  });
} else {
  TESTS.forEach((config) => {
    // Skip tests that don't have API keys configured
    if (config.apiKey === undefined || config.apiKey === "") {
      return;
    }
    describe(`${config.provider}/${config.model}`, () => {
      vi.setConfig({ testTimeout: 30000 });
      testConfig({ name: config.model, ...config });
    });
  });
}

describe("Configuration", () => {
  it('should have correct default API base for "llama.cpp"', () => {
    const llama = constructLlmApi({ provider: "llama.cpp", apiKey: "sk-xxx" });
    expect((llama as OpenAIApi).openai.baseURL).toBe(
      "http://127.0.0.1:8080/v1/",
    );
  });

  it('should respect explicit apiBase for "llama.cpp"', () => {
    const llama = constructLlmApi({
      provider: "llama.cpp",
      apiKey: "sk-xxx",
      apiBase: "http://myhost:9090/v1/",
    });
    expect((llama as OpenAIApi).openai.baseURL).toBe("http://myhost:9090/v1/");
  });

  it('should have correct default API base for "openai"', () => {
    const openai = constructLlmApi({ provider: "openai", apiKey: "sk-xxx" });
    expect((openai as OpenAIApi).openai.baseURL).toBe(
      "https://api.openai.com/v1/",
    );
  });
});
