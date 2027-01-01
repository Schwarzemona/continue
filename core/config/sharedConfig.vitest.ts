// File name: sharedConfig.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { describe, expect, it } from "vitest";

import type { ContinueConfig } from "..";
import {
  modifyAnyConfigWithSharedConfig,
  salvageSharedConfig,
} from "./sharedConfig";

function baseConfig(): ContinueConfig {
  return {
    ui: { enableHooks: true },
  } as ContinueConfig;
}

describe("enableHooks in sharedConfig", () => {
  it("ワークスペースconfig側のenableHooksはsharedConfig未設定でfalseに上書きされる", () => {
    const result = modifyAnyConfigWithSharedConfig(baseConfig(), {});
    expect(result.ui?.enableHooks).toBe(false);
  });

  it("sharedConfigで有効化した場合のみtrueになる", () => {
    const result = modifyAnyConfigWithSharedConfig(baseConfig(), {
      enableHooks: true,
    });
    expect(result.ui?.enableHooks).toBe(true);
  });

  it("salvageではbooleanのenableHooksだけ拾う", () => {
    expect(salvageSharedConfig({ enableHooks: true })).toEqual({
      enableHooks: true,
    });
    expect(salvageSharedConfig({ enableHooks: "yes" })).toEqual({});
    expect(salvageSharedConfig({})).toEqual({});
  });
});

describe("webSearch settings in sharedConfig", () => {
  it("sharedConfigのURLとキー名がexperimentalへ適用される", () => {
    const result = modifyAnyConfigWithSharedConfig(baseConfig(), {
      webSearchUrl: "https://search.example.com",
      webSearchQueryParam: "query",
    });
    expect(result.experimental?.webSearchUrl).toBe(
      "https://search.example.com",
    );
    expect(result.experimental?.webSearchQueryParam).toBe("query");
  });

  it("sharedConfig未設定ならconfig側の値を残す", () => {
    const config = {
      experimental: { webSearchUrl: "https://config.example.com" },
    } as ContinueConfig;
    const result = modifyAnyConfigWithSharedConfig(config, {});
    expect(result.experimental?.webSearchUrl).toBe(
      "https://config.example.com",
    );
  });
});
