// File name: ChatConfigPanel.test.tsx
// © 2026 Schwarzemona All rights reserved.
import { act } from "@testing-library/react";
import { addAndSelectMockLlm } from "../../../util/test/config";
import { renderWithProviders } from "../../../util/test/render";
import {
  getElementByText,
  sendInputWithMockedResponse,
} from "../../../util/test/utils";
import { Chat } from "../Chat";

/**
 * 設定は会話欄の右側パネルとして併存するため、
 * /config 表示中も会話本文の描画(仮想化)が止まってはいけない。
 */
test("設定パネル表示中(/config)でも会話本文が描画される", async () => {
  const { ideMessenger, store } = await renderWithProviders(<Chat />, {
    routerProps: { initialEntries: ["/config?tab=settings"] },
  });

  await act(async () => {
    addAndSelectMockLlm(store, ideMessenger);
  });

  const CONTENT = "Response shown beside the config panel";
  const INPUT = "hello";

  await sendInputWithMockedResponse(ideMessenger, INPUT, [
    { role: "assistant", content: CONTENT },
  ]);

  await getElementByText(CONTENT);
});
