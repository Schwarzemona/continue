// File name: Layout.test.tsx
// © 2026 Schwarzemona All rights reserved.
import { act, screen } from "@testing-library/react";
import { Route, Routes, useLocation } from "react-router-dom";
import { vi } from "vitest";
import { renderWithProviders } from "../util/test/render";
import Layout from "./Layout";

function LocationProbe() {
  const location = useLocation();
  return (
    <div data-testid="location">{`${location.pathname}${location.search}`}</div>
  );
}

async function renderLayout(initialEntry: string) {
  return renderWithProviders(
    <>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<div data-testid="chat-view" />} />
          <Route path="/config" element={<div data-testid="config-view" />} />
          <Route path="/history" element={<div data-testid="history-view" />} />
        </Route>
      </Routes>
      <LocationProbe />
    </>,
    { routerProps: { initialEntries: [initialEntry] } },
  );
}

describe("Layout のセッション関連メッセージ処理", () => {
  test("newSession でも設定パネルは閉じない", async () => {
    const { ideMessenger } = await renderLayout("/config?tab=settings");

    await act(async () => {
      ideMessenger.mockMessageToWebview("newSession", undefined);
      await new Promise((resolve) => {
        setTimeout(resolve, 300);
      });
    });

    expect(screen.getByTestId("location").textContent).toBe(
      "/config?tab=settings",
    );
  });

  test("focusContinueInputWithNewSession でも設定パネルは閉じない", async () => {
    const { ideMessenger } = await renderLayout("/config?tab=rules");

    await act(async () => {
      ideMessenger.mockMessageToWebview(
        "focusContinueInputWithNewSession",
        undefined,
      );
      await new Promise((resolve) => {
        setTimeout(resolve, 300);
      });
    });

    expect(screen.getByTestId("location").textContent).toBe(
      "/config?tab=rules",
    );
  });

  test("会話欄を表示していないページでは newSession で会話へ遷移する", async () => {
    const { ideMessenger } = await renderLayout("/history");

    await act(async () => {
      ideMessenger.mockMessageToWebview("newSession", undefined);
      await new Promise((resolve) => {
        setTimeout(resolve, 300);
      });
    });

    expect(screen.getByTestId("location").textContent).toBe("/");
  });
});

test("Layout は Ctrl+C でクリップボードを手動書き込みしない", async () => {
  const originalClipboard = navigator.clipboard;
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  });

  const getSelectionSpy = vi
    .spyOn(window, "getSelection")
    .mockReturnValue({ toString: () => "selected" } as unknown as Selection);

  try {
    await renderLayout("/");

    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          code: "KeyC",
          ctrlKey: true,
        }),
      );
      await new Promise((resolve) => {
        setTimeout(resolve, 150);
      });
    });

    expect(writeText).not.toHaveBeenCalled();
  } finally {
    getSelectionSpy.mockRestore();
    Object.defineProperty(navigator, "clipboard", {
      value: originalClipboard,
      configurable: true,
    });
  }
});
