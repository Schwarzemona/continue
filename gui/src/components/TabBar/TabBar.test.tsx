// File name: TabBar.test.tsx
// © 2026 Schwarzemona All rights reserved.
import { render, screen } from "@testing-library/react";
import { NEW_SESSION_TITLE } from "core/util/constants";
import { Provider } from "react-redux";
import { expect, test } from "vitest";
import { MockIdeMessenger } from "../../context/MockIdeMessenger";
import { setupStore } from "../../redux/store";
import { TabBar } from "./TabBar";

test("TabBar is displayed even with only a single tab", () => {
  const store = setupStore({ ideMessenger: new MockIdeMessenger() });

  // ParallelListeners 経由のモックセッション読み込みを避け、初期タブ1枚のままレンダリングする
  render(
    <Provider store={store}>
      <TabBar />
    </Provider>,
  );

  expect(store.getState().tabs.tabs.length).toBe(1);
  // 初期タブはセッションと紐付けられ、タイトルは NEW_SESSION_TITLE になる
  expect(screen.getByText(NEW_SESSION_TITLE)).toBeVisible();
});
