// File name: configPanel.test.tsx
// © 2026 Schwarzemona All rights reserved.
import { screen, waitFor } from "@testing-library/react";
import { Route, Routes, useLocation } from "react-router-dom";
import ConfigPage from ".";
import { renderWithProviders } from "../../util/test/render";
import {
  CONFIG_PANEL_HANDLE_WIDTH,
  DEFAULT_CONFIG_PANEL_WIDTH,
  MAX_CONFIG_PANEL_WIDTH,
  MIN_CHAT_AREA_WIDTH,
  MIN_CONFIG_PANEL_WIDTH,
  fitConfigPanelWidth,
} from "./configPanelState";

function LocationProbe() {
  const location = useLocation();
  return (
    <div data-testid="location">{`${location.pathname}${location.search}`}</div>
  );
}

async function renderConfigPanel(initialEntry: string) {
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/" element={<div data-testid="chat-view" />} />
        <Route path="/config" element={<ConfigPage />} />
      </Routes>
      <LocationProbe />
    </>,
    { routerProps: { initialEntries: [initialEntry] } },
  );
}

describe("設定パネル", () => {
  test("カテゴリタブの横並びと閉じるボタンを持ち、戻るタブは持たない", async () => {
    await renderConfigPanel("/config?tab=settings");

    expect(screen.getByRole("navigation")).toBeTruthy();
    for (const tabId of [
      "models",
      "rules",
      "tools",
      "configs",
      "indexing",
      "settings",
      "help",
    ]) {
      expect(screen.queryByTestId(`tab-${tabId}`)).not.toBeNull();
    }
    expect(screen.queryByTestId("tab-back")).toBeNull();
    // 閉じるボタンは廃し、カテゴリタブの再押下で閉じる
    expect(screen.queryByTestId("config-panel-close")).toBeNull();
  });

  test("ヘッダーにアクティブなカテゴリ名を表示する", async () => {
    await renderConfigPanel("/config?tab=rules");

    expect(screen.getByTestId("config-panel-title").textContent).toBe("ルール");
  });

  test("カテゴリタブのクリックでtabパラメータが更新される", async () => {
    const { user } = await renderConfigPanel("/config?tab=settings");

    await user.click(screen.getByTestId("tab-models"));

    await waitFor(() => {
      expect(screen.getByTestId("location").textContent).toBe(
        "/config?tab=models",
      );
    });
  });

  test("開いているカテゴリタブの再押下で会話へ戻る", async () => {
    const { user } = await renderConfigPanel("/config?tab=settings");

    await user.click(screen.getByTestId("tab-settings"));

    await waitFor(() => {
      expect(screen.getByTestId("location").textContent).toBe("/");
    });
  });

  test("カテゴリごとに本文のスクロール位置を復元する", async () => {
    const { user } = await renderConfigPanel("/config?tab=settings");

    const content = screen.getByTestId("config-panel-content");
    // jsdom ではレイアウトされないため、値を保持する差し替えを使う
    let scrollTop = 0;
    Object.defineProperty(content, "scrollTop", {
      configurable: true,
      get: () => scrollTop,
      set: (value: number) => {
        scrollTop = value;
      },
    });

    // settings で 120 までスクロールしたことにする
    scrollTop = 120;
    content.dispatchEvent(new Event("scroll"));

    // 未訪問のカテゴリへ切り替え → 先頭から開始
    await user.click(screen.getByTestId("tab-rules"));
    await waitFor(() => {
      expect(scrollTop).toBe(0);
    });

    // settings へ戻る → 見ていた位置を復元
    await user.click(screen.getByTestId("tab-settings"));
    await waitFor(() => {
      expect(scrollTop).toBe(120);
    });

    // rules は先頭のまま
    await user.click(screen.getByTestId("tab-rules"));
    await waitFor(() => {
      expect(scrollTop).toBe(0);
    });
  });
});

describe("fitConfigPanelWidth", () => {
  test("会話欄の最低幅を確保できるなら要求幅をそのまま使う", () => {
    expect(fitConfigPanelWidth(DEFAULT_CONFIG_PANEL_WIDTH, 1200)).toBe(
      DEFAULT_CONFIG_PANEL_WIDTH,
    );
  });

  test("コンテナが狭いなら会話欄の最低幅を引いた幅まで縮める", () => {
    const containerWidth = 700;
    const requestedWidth = 600;
    expect(fitConfigPanelWidth(requestedWidth, containerWidth)).toBe(
      containerWidth - CONFIG_PANEL_HANDLE_WIDTH - MIN_CHAT_AREA_WIDTH,
    );
  });

  test("要求幅が上限を超えていれば上限に抑える", () => {
    expect(fitConfigPanelWidth(1000, 2400)).toBe(MAX_CONFIG_PANEL_WIDTH);
  });

  test("極端に狭いコンテナではコンテナ内に収まるまで縮める", () => {
    expect(fitConfigPanelWidth(DEFAULT_CONFIG_PANEL_WIDTH, 300)).toBe(
      300 - CONFIG_PANEL_HANDLE_WIDTH,
    );
  });

  test("計測前(0)は許可範囲に収める", () => {
    expect(fitConfigPanelWidth(DEFAULT_CONFIG_PANEL_WIDTH, 0)).toBe(
      DEFAULT_CONFIG_PANEL_WIDTH,
    );
    expect(fitConfigPanelWidth(100, 0)).toBe(MIN_CONFIG_PANEL_WIDTH);
  });
});
