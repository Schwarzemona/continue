// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { fireEvent, render, screen } from "@testing-library/react";
import { LLMInteractionStartChat } from "core";
import { describe, expect, it } from "vitest";
import Start from "./Start";

const baseStart: LLMInteractionStartChat = {
  kind: "startChat",
  interactionId: "test-interaction",
  timestamp: 0,
  provider: "openai",
  messages: [{ role: "user", content: "hello" }],
  options: { model: "test-model" },
  toolNames: ["grep_search", "grep_search", "read_file"],
  requestBody: {
    model: "test-model",
    tools: [{ type: "function", function: { name: "grep_search" } }],
  },
};

function preTexts(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll("pre")).map(
    (pre) => pre.textContent ?? "",
  );
}

describe("Start", () => {
  it("ツール一覧の同名ツールに回数を添える", () => {
    const { container } = render(<Start item={baseStart} />);

    fireEvent.click(screen.getByText("ツール (3)"));

    expect(
      preTexts(container).some((text) =>
        text.includes("grep_search ×2 (重複)"),
      ),
    ).toBe(true);
  });

  it("送信ペイロードと内部設定を分けて表示する", () => {
    const { container } = render(<Start item={baseStart} />);

    const payloadLabel = screen.getByText("送信ペイロード");
    const optionsLabel = screen.getByText("内部設定");
    expect(payloadLabel).toBeDefined();
    expect(optionsLabel).toBeDefined();

    fireEvent.click(payloadLabel);
    expect(preTexts(container).some((text) => text.includes('"tools"'))).toBe(
      true,
    );

    fireEvent.click(optionsLabel);
    expect(
      preTexts(container).some((text) => text.includes('"test-model"')),
    ).toBe(true);
  });

  it("requestBody が無い場合は記録されていない旨を示す", () => {
    render(
      <Start
        item={{ ...baseStart, requestBody: undefined, toolNames: undefined }}
      />,
    );

    fireEvent.click(screen.getByText("送信ペイロード"));

    expect(
      screen.getByText(
        "この経路では送信ペイロードが記録されません。下の内部設定のみが表示されています。",
      ),
    ).toBeDefined();
  });
});
