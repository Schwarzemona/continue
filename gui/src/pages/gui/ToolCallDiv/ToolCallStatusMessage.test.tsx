// File name: ToolCallStatusMessage.test.tsx
// © 2026 Schwarzemona All rights reserved.
// © 2026 Schwarzemona All rights reserved.
import { render } from "@testing-library/react";
import type { Tool, ToolCallState, ToolStatus } from "core";
import { describe, expect, it } from "vitest";
import { ToolCallStatusMessage } from "./ToolCallStatusMessage";

const readFileLikeTool: Tool = {
  type: "function",
  displayTitle: "Read File",
  wouldLikeTo: "{{{ filepath }}}を読み込みます",
  isCurrently: "{{{ filepath }}}を読み込み中",
  hasAlready: "{{{ filepath }}}の読み込みに成功",
  hasFailed: "{{{ filepath }}}の読み込みに失敗",
  hasCanceled: "ファイルの読み込みを中止しました",
  readonly: true,
  isInstant: true,
  group: "BuiltIn",
  function: {
    name: "readFile",
    description: "既存のファイルの内容を返します。",
  },
};

// displayTitle のみ持つツール(MCP・カスタムツール相当)
const bareTool: Tool = {
  type: "function",
  displayTitle: "My Custom",
  readonly: false,
  group: "MCP",
  function: { name: "myCustom" },
};

function buildState(status: ToolStatus, parsedArgs: unknown): ToolCallState {
  return {
    toolCallId: "call-1",
    toolCall: {
      id: "call-1",
      type: "function",
      function: { name: "readFile", arguments: JSON.stringify(parsedArgs) },
    },
    status,
    parsedArgs,
  };
}

function renderTitle(tool: Tool | undefined, state: ToolCallState): string {
  const { container, unmount } = render(
    <ToolCallStatusMessage tool={tool} toolCallState={state} />,
  );
  // tool 未解決のケースはdivを返さないので、描画結果そのものを参照する
  const text =
    container.querySelector("[data-testid='tool-call-title']")?.textContent ??
    container.textContent ??
    "";
  // 同一テスト内で複数回呼び出すため、描画を明示的に取り除く
  unmount();
  return text;
}

describe("ToolCallStatusMessage", () => {
  it("実行前(generating)は wouldLikeTo の「〜します」を表示する", () => {
    expect(renderTitle(readFileLikeTool, buildState("generating", {}))).toBe(
      "を読み込みます",
    );
  });

  it("実行前(generated)も wouldLikeTo を維持する", () => {
    expect(
      renderTitle(
        readFileLikeTool,
        buildState("generated", { filepath: "src/a.ts" }),
      ),
    ).toBe("src/a.tsを読み込みます");
  });

  it("実行中(calling)は isCurrently の「〜中」を表示する", () => {
    expect(
      renderTitle(
        readFileLikeTool,
        buildState("calling", { filepath: "src/a.ts" }),
      ),
    ).toBe("src/a.tsを読み込み中");
  });

  it("isInstant のツールでも calling は進行中の文言を表示する", () => {
    expect(readFileLikeTool.isInstant).toBe(true);
    expect(
      renderTitle(
        readFileLikeTool,
        buildState("calling", { filepath: "src/a.ts" }),
      ),
    ).toBe("src/a.tsを読み込み中");
  });

  it("成功(done)は hasAlready の「〜に成功」を表示する", () => {
    expect(
      renderTitle(
        readFileLikeTool,
        buildState("done", { filepath: "src/a.ts" }),
      ),
    ).toBe("src/a.tsの読み込みに成功");
  });

  it("失敗(errored)は hasFailed の「〜に失敗」を表示する", () => {
    expect(
      renderTitle(
        readFileLikeTool,
        buildState("errored", { filepath: "src/a.ts" }),
      ),
    ).toBe("src/a.tsの読み込みに失敗");
  });

  it("中止(canceled)は hasCanceled の「〜を中止しました」を表示する", () => {
    expect(
      renderTitle(
        readFileLikeTool,
        buildState("canceled", { filepath: "src/a.ts" }),
      ),
    ).toBe("ファイルの読み込みを中止しました");
  });

  it("完了系文言を持たないツールはツール名由来の文言へフォールバックする", () => {
    expect(renderTitle(bareTool, buildState("done", {}))).toBe(
      "My Customツールの実行に成功",
    );
    expect(renderTitle(bareTool, buildState("errored", {}))).toBe(
      "My Customツールの実行に失敗",
    );
    expect(renderTitle(bareTool, buildState("canceled", {}))).toBe(
      "My Customツールを中止しました",
    );
  });

  it("プレースホルダを解決できない完了系文言はツール名由来の文言へ倒す", () => {
    // generating 途中で中止され parsedArgs が不完全なケース
    expect(renderTitle(readFileLikeTool, buildState("done", {}))).toBe(
      "Read Fileツールの実行に成功",
    );
    expect(renderTitle(readFileLikeTool, buildState("errored", {}))).toBe(
      "Read Fileツールの実行に失敗",
    );
  });

  it("ツールが解決できない場合は簡素な文言を返す", () => {
    expect(renderTitle(undefined, buildState("done", {}))).toBe("ツールを使用");
  });
});
