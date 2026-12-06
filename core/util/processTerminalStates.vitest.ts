import { ChildProcess, spawn } from "node:child_process";
import { describe, expect, it, vi } from "vitest";
import {
  getTreeKillCommand,
  isStopRequested,
  killProcessTree,
} from "./processTerminalStates";

vi.mock("node:child_process", () => ({
  spawn: vi.fn(() => ({
    once: vi.fn((event: string, cb: () => void) => {
      if (event === "close") {
        cb();
      }
    }),
  })),
}));

function createMockChildProcess(pid?: number): ChildProcess {
  return {
    pid,
    killed: false,
    kill: vi.fn(() => true),
  } as unknown as ChildProcess;
}

function withPlatform<T>(platform: NodeJS.Platform, run: () => T): T {
  const original = process.platform;
  Object.defineProperty(process, "platform", {
    value: platform,
    configurable: true,
  });
  try {
    return run();
  } finally {
    Object.defineProperty(process, "platform", {
      value: original,
      configurable: true,
    });
  }
}

describe("getTreeKillCommand", () => {
  it("uses taskkill for the whole tree on Windows", () => {
    expect(getTreeKillCommand(4321, "win32")).toEqual({
      command: "taskkill",
      args: ["/PID", "4321", "/T", "/F"],
    });
  });

  it("returns no tree kill command outside Windows", () => {
    expect(getTreeKillCommand(4321, "linux")).toBeNull();
    expect(getTreeKillCommand(4321, "darwin")).toBeNull();
  });
});

describe("killProcessTree", () => {
  it("signals the child and sweeps its descendants on Windows", () => {
    vi.mocked(spawn).mockClear();
    const childProc = createMockChildProcess(4321);

    withPlatform("win32", () => killProcessTree(childProc, "SIGTERM"));

    expect(childProc.kill).toHaveBeenCalledWith("SIGTERM");
    expect(spawn).toHaveBeenCalledWith(
      "taskkill",
      ["/PID", "4321", "/T", "/F"],
      { stdio: "ignore" },
    );
  });

  it("only signals the child on other platforms", () => {
    vi.mocked(spawn).mockClear();
    const childProc = createMockChildProcess(4321);

    withPlatform("linux", () => killProcessTree(childProc, "SIGKILL"));

    expect(childProc.kill).toHaveBeenCalledWith("SIGKILL");
    expect(spawn).not.toHaveBeenCalled();
  });

  it("kills the parent only as a fallback after taskkill completes", () => {
    const childProc = createMockChildProcess(4321);
    let onKillerClose: (() => void) | undefined;
    vi.mocked(spawn).mockImplementationOnce(
      () =>
        ({
          once: vi.fn((event: string, cb: () => void) => {
            if (event === "close") {
              onKillerClose = cb;
            }
          }),
        }) as never,
    );

    withPlatform("win32", () => killProcessTree(childProc, "SIGTERM"));

    // taskkill が列挙する前に親を kill すると孫を列挙できず遗跡するため、未完了では kill してはならない
    expect(childProc.kill).not.toHaveBeenCalled();

    // taskkill 完了後も親が生きていれば直接 kill にフォールバックする
    onKillerClose?.();
    expect(childProc.kill).toHaveBeenCalledWith("SIGTERM");
  });
});

describe("isStopRequested", () => {
  it("records the processes that were asked to stop", () => {
    const stopped = createMockChildProcess(undefined);
    const untouched = createMockChildProcess(undefined);

    withPlatform("linux", () => killProcessTree(stopped, "SIGTERM"));

    expect(isStopRequested(stopped)).toBe(true);
    expect(isStopRequested(untouched)).toBe(false);
  });
});
