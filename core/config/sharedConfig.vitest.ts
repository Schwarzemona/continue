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
