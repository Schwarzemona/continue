// File name: vscode.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockOpenTextDocument, mockShowTextDocument, mockTabGroupsAll } =
  vi.hoisted(() => ({
    mockOpenTextDocument: vi.fn(),
    mockShowTextDocument: vi.fn(),
    mockTabGroupsAll: [] as unknown[],
  }));

vi.mock("node-machine-id", () => ({
  machineIdSync: vi.fn(() => "test-machine-id"),
}));

vi.mock("vscode", () => ({
  workspace: {
    openTextDocument: (uri: unknown) => mockOpenTextDocument(uri),
  },
  window: {
    showTextDocument: (doc: unknown, options: unknown) =>
      mockShowTextDocument(doc, options),
    tabGroups: {
      get all() {
        return mockTabGroupsAll;
      },
    },
  },
}));

describe("openEditorAndRevealRange", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  const uri = { toString: () => "file:///workspace/a.ts" } as never;

  it("opens the document, shows it, and resolves with the editor", async () => {
    const { openEditorAndRevealRange } = await import("./vscode");
    const revealRange = vi.fn();
    const editor = { revealRange };
    mockOpenTextDocument.mockResolvedValue({});
    mockShowTextDocument.mockResolvedValue(editor);

    const range = { start: {}, end: {} } as never;
    const result = await openEditorAndRevealRange(uri, range);

    expect(result).toBe(editor);
    expect(revealRange).toHaveBeenCalledWith(range);
  });

  it("rejects (instead of hanging forever) when openTextDocument fails", async () => {
    const { openEditorAndRevealRange } = await import("./vscode");
    mockOpenTextDocument.mockRejectedValue(new Error("cannot open"));

    await expect(openEditorAndRevealRange(uri)).rejects.toThrow("cannot open");
  });

  it("releases the serialization flag when showTextDocument fails, so later opens do not hang", async () => {
    const { openEditorAndRevealRange } = await import("./vscode");

    // First call fails at showTextDocument stage
    mockOpenTextDocument.mockResolvedValueOnce({});
    mockShowTextDocument.mockRejectedValueOnce(new Error("cannot show"));
    await expect(openEditorAndRevealRange(uri)).rejects.toThrow("cannot show");

    // A subsequent call must not wait forever on the in-process flag
    const editor = { revealRange: vi.fn() };
    mockOpenTextDocument.mockResolvedValueOnce({});
    mockShowTextDocument.mockResolvedValueOnce(editor);
    await expect(openEditorAndRevealRange(uri)).resolves.toBe(editor);
  });

  it("serializes showTextDocument calls (no concurrent showing)", async () => {
    const { openEditorAndRevealRange } = await import("./vscode");
    let inFlight = 0;
    let maxInFlight = 0;
    mockOpenTextDocument.mockResolvedValue({});
    mockShowTextDocument.mockImplementation(async () => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 10));
      inFlight -= 1;
      return { revealRange: vi.fn() };
    });

    await Promise.all([
      openEditorAndRevealRange(uri),
      openEditorAndRevealRange(uri),
    ]);

    expect(maxInFlight).toBe(1);
  });
});

describe("getViewColumnOfFile", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockTabGroupsAll.length = 0;
  });

  // Real VS Code document tabs carry a vscode.Uri (object) on input.uri,
  // not a plain string.
  it("returns the view column of the tab group that already has the file open", async () => {
    const { getViewColumnOfFile } = await import("./vscode");

    mockTabGroupsAll.push({
      viewColumn: 2,
      tabs: [
        {
          input: {
            uri: { toString: () => "file:///workspace/b.ts" },
          },
        },
        {
          input: {
            uri: { toString: () => "file:///workspace/a.ts" },
          },
        },
      ],
    });

    const result = getViewColumnOfFile({
      toString: () => "file:///workspace/a.ts",
    } as never);

    expect(result).toBe(2);
  });

  it("returns undefined when the file is not open in any tab group", async () => {
    const { getViewColumnOfFile } = await import("./vscode");

    mockTabGroupsAll.push({
      viewColumn: 1,
      tabs: [
        {
          input: {
            uri: { toString: () => "file:///workspace/other.ts" },
          },
        },
      ],
    });

    const result = getViewColumnOfFile({
      toString: () => "file:///workspace/a.ts",
    } as never);

    expect(result).toBeUndefined();
  });
});

describe("getViewColumnOfFile (defensive against odd tabs)", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockTabGroupsAll.length = 0;
  });

  it("skips tabs whose input is undefined or has no uri, without throwing", async () => {
    const { getViewColumnOfFile } = await import("./vscode");

    mockTabGroupsAll.push({
      viewColumn: 3,
      tabs: [
        { input: undefined },
        { input: { viewType: "schwarzemona.continueGUIView" } },
        {
          input: {
            uri: { toString: () => "file:///workspace/a.ts" },
          },
        },
      ],
    });

    const result = getViewColumnOfFile({
      toString: () => "file:///workspace/a.ts",
    } as never);

    expect(result).toBe(3);
  });
});
