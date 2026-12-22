// File name: ResultGroup.test.tsx
// © 2026 Schwarzemona All rights reserved.
import { render } from "@testing-library/react";
import type { LLMInteractionMessage } from "core";
import { describe, expect, it } from "vitest";

import ResultGroup from "./ResultGroup";

function messageItem(
  role: "thinking" | "assistant",
  timestamp: number,
): LLMInteractionMessage {
  return {
    kind: "message",
    interactionId: "test-interaction",
    timestamp,
    message: { role, content: `chunk-${timestamp}` },
  };
}

describe("ResultGroup", () => {
  it("グループをまたぐ連続する同一ロールではロールラベルを1回だけ表示する", () => {
    const group1 = [messageItem("thinking", 1), messageItem("thinking", 2)];
    const group2 = [messageItem("thinking", 3), messageItem("thinking", 4)];

    const { container } = render(
      <>
        <ResultGroup group={group1} />
        <ResultGroup group={group2} prevGroupItem={group1.at(-1)} />
      </>,
    );

    const text = container.textContent ?? "";
    expect(text.split("thinking").length - 1).toBe(1);
    expect(text).toContain("chunk-4");
  });

  it("prevGroupItem がない場合はグループ先頭でロールラベルを表示する", () => {
    const group = [messageItem("thinking", 1), messageItem("thinking", 2)];

    const { container } = render(<ResultGroup group={group} />);

    const text = container.textContent ?? "";
    expect(text.split("thinking").length - 1).toBe(1);
  });

  it("ロールが変わった場合は新しいロールラベルを表示する", () => {
    const group1 = [messageItem("thinking", 1)];
    const group2 = [messageItem("assistant", 2)];

    const { container } = render(
      <>
        <ResultGroup group={group1} />
        <ResultGroup group={group2} prevGroupItem={group1.at(-1)} />
      </>,
    );

    const text = container.textContent ?? "";
    expect(text).toContain("thinking");
    expect(text).toContain("assistant");
  });
});
