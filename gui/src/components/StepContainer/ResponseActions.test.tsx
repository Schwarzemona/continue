// File name: ResponseActions.test.tsx
// © 2026 Schwarzemona All rights reserved.
// New in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { screen } from "@testing-library/react";
import type { ChatHistoryItem } from "core";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../util/test/render";
import ResponseActions from "./ResponseActions";

const assistantItem: ChatHistoryItem = {
  message: { role: "assistant", content: "Once upon a time" },
  contextItems: [],
};

async function renderResponseActions(params: {
  isLast: boolean;
  isTruncated: boolean;
}) {
  const onContinueGeneration = vi.fn();
  const utils = await renderWithProviders(
    <ResponseActions
      isLast={params.isLast}
      isTruncated={params.isTruncated}
      index={0}
      item={assistantItem}
      onDelete={vi.fn()}
      onContinueGeneration={onContinueGeneration}
    />,
  );
  return { ...utils, onContinueGeneration };
}

describe("ResponseActions", () => {
  it("末尾ターンでは truncation 判定と無関係に「生成を続行させる」を表示する", async () => {
    // モデルが句読点境界などで意図せず停止した場合も続行できることが目的
    await renderResponseActions({ isLast: true, isTruncated: false });
    expect(
      screen.getByTestId("continue-generation-button-0"),
    ).toBeInTheDocument();
  });

  it("末尾でないターンで trunc でない場合は表示しない", async () => {
    await renderResponseActions({ isLast: false, isTruncated: false });
    expect(
      screen.queryByTestId("continue-generation-button-0"),
    ).not.toBeInTheDocument();
  });

  it("末尾でないターンでも trunc 判定なら従来どおり表示する", async () => {
    await renderResponseActions({ isLast: false, isTruncated: true });
    expect(
      screen.getByTestId("continue-generation-button-0"),
    ).toBeInTheDocument();
  });

  it("クリックで onContinueGeneration が呼ばれる", async () => {
    const { user, onContinueGeneration } = await renderResponseActions({
      isLast: true,
      isTruncated: false,
    });
    await user.click(screen.getByTestId("continue-generation-button-0"));
    expect(onContinueGeneration).toHaveBeenCalledTimes(1);
  });
});
