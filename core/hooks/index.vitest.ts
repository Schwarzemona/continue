// File name: index.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sharedConfigState: { enableHooks?: boolean } = {};

vi.mock("../util/GlobalContext", () => ({
  GlobalContext: class {
    getSharedConfig() {
      return { ...sharedConfigState };
    }
    updateSharedConfig(values: { enableHooks?: boolean }) {
      Object.assign(sharedConfigState, values);
      return { ...sharedConfigState };
    }
  },
}));

import { firePreToolUse, isHooksEnabled, setHooksEnabled } from "./index";

describe("hooks engine enable flag", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hooks-engine-"));
    fs.mkdirSync(path.join(tmpDir, ".continue"), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, ".continue", "settings.json"),
      JSON.stringify({
        hooks: {
          PreToolUse: [
            {
              hooks: [
                {
                  type: "command",
                  command: "echo blocked-by-hook >&2; exit 2",
                },
              ],
            },
          ],
        },
      }),
    );
    delete sharedConfigState.enableHooks;
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("既定OFFでは発火しない", async () => {
    expect(isHooksEnabled()).toBe(false);
    const result = await firePreToolUse(
      { cwd: tmpDir },
      "Terminal",
      {},
      "tool-1",
    );
    expect(result.blocked).toBe(false);
    expect(result.results).toHaveLength(0);
  });

  it("ONにするとプロジェクト設定のフックが発火してブロックできる", async () => {
    setHooksEnabled(true);
    expect(isHooksEnabled()).toBe(true);
    const result = await firePreToolUse(
      { cwd: tmpDir },
      "Terminal",
      {},
      "tool-1",
    );
    expect(result.blocked).toBe(true);
    expect(result.blockReason).toContain("blocked-by-hook");
  });
});
