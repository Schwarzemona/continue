// File name: Layout.test.tsx
// © 2026 Schwarzemona All rights reserved.
import { act, screen } from "@testing-library/react";
import { Route, Routes, useLocation } from "react-router-dom";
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
