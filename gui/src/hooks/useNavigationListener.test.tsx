// File name: useNavigationListener.test.tsx
// © 2026 Schwarzemona All rights reserved.
import { screen, waitFor } from "@testing-library/react";
import { Route, Routes, useLocation } from "react-router-dom";
import { renderWithProviders } from "../util/test/render";
import { useNavigationListener } from "./useNavigationListener";

function LocationProbe() {
  const location = useLocation();
  return (
    <div data-testid="location">{`${location.pathname}${location.search}`}</div>
  );
}

/** useNavigationListener だけを登録するための probe */
function NavigationProbe() {
  useNavigationListener();
  return null;
}

async function renderProbe(initialEntry: string) {
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/" element={<div data-testid="chat-view" />} />
        <Route path="/config" element={<NavigationProbe />} />
        <Route path="/other" element={<NavigationProbe />} />
      </Routes>
      <LocationProbe />
    </>,
    { routerProps: { initialEntries: [initialEntry] } },
  );
}

describe("useNavigationListener", () => {
  test("設定パネル表示中はdiff操作由来のメッセージでも会話へ遷移しない", async () => {
    const { ideMessenger } = await renderProbe("/config?tab=settings");

    // 編集(diff)の accept/skip 後に IDE 側から届くメッセージ
    ideMessenger.mockMessageToWebview(
      "focusContinueInputWithoutClear",
      undefined,
    );

    // 遷移が発生するなら repost 遅延(200ms)を越えて確定する
    await new Promise((resolve) => {
      setTimeout(resolve, 400);
    });

    expect(screen.getByTestId("location").textContent).toBe(
      "/config?tab=settings",
    );
  });

  test("会話欄を表示していないページでは会話へ遷移する", async () => {
    const { ideMessenger } = await renderProbe("/other");

    ideMessenger.mockMessageToWebview("focusContinueInput", undefined);

    await waitFor(() => {
      expect(screen.getByTestId("location").textContent).toBe("/");
    });
  });
});
