// File name: ChatInputKeyboard.test.tsx
// © 2026 Schwarzemona All rights reserved.

import { act, screen } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import {
  addAndSelectMockLlm,
  triggerConfigUpdate,
} from "../../../util/test/config";
import { renderWithProviders } from "../../../util/test/render";
import {
  getElementByTestId,
  getElementByText,
  getMainEditor,
} from "../../../util/test/utils";
import { Chat } from "../Chat";

/** prosemirror-keymap の `Mod` 解決（Mac では Cmd、それ以外では Ctrl）と同じ判定 */
const modIsMeta = /Mac|iP(hone|[oa]d)/.test(
  (navigator as unknown as { platform?: string }).platform ?? "",
);

/**
 * エディタの keydown ハンドラ（TipTap の拡張キーボードショートカットを含む）へ
 * 合成キーイベントを渡す。jsdom 上では focus を経由せずに直接呼ぶ。
 */
function pressKey(
  editor: Editor,
  key: string,
  modifiers: { mod?: boolean; alt?: boolean; shift?: boolean } = {},
): boolean {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    metaKey: modifiers.mod === true && modIsMeta,
    ctrlKey: modifiers.mod === true && !modIsMeta,
    altKey: modifiers.alt === true,
    shiftKey: modifiers.shift === true,
  });

  return (
    editor.view.someProp("handleKeyDown", (handler) =>
      handler(editor.view, event),
    ) === true
  );
}

function getParagraphTexts(editor: Editor): string[] {
  const texts: string[] = [];
  editor.state.doc.forEach((node) => texts.push(node.textContent));
  return texts;
}

describe("チャット入力のキー割り当て", () => {
  it("単独の Enter は送信ではなく改行になる", async () => {
    const { store } = await renderWithProviders(<Chat />);
    const editor = await getMainEditor();

    await act(async () => {
      editor.commands.insertContent("first line");
    });

    let handled = false;
    await act(async () => {
      handled = pressKey(editor, "Enter");
    });

    expect(handled).toBe(true);
    // 送信されず、段落が分割されている
    expect(getParagraphTexts(editor)).toEqual(["first line", ""]);
    expect(store.getState().session.history.length).toBe(0);
  });

  it("Shift + Enter でも改行になる", async () => {
    const { store } = await renderWithProviders(<Chat />);
    const editor = await getMainEditor();

    await act(async () => {
      editor.commands.insertContent("first line");
    });

    await act(async () => {
      pressKey(editor, "Enter", { shift: true });
    });

    expect(getParagraphTexts(editor)).toEqual(["first line", ""]);
    expect(store.getState().session.history.length).toBe(0);
  });

  it("Mod + Enter で送信される", async () => {
    const { ideMessenger, store } = await renderWithProviders(<Chat />);
    const CONTENT = "Expected response";
    const INPUT = "User input";

    await act(async () => {
      addAndSelectMockLlm(store, ideMessenger);
    });

    const editor = await getMainEditor();
    ideMessenger.chatResponse = [{ role: "assistant", content: CONTENT }];

    await act(async () => {
      editor.commands.insertContent(INPUT);
    });

    await act(async () => {
      pressKey(editor, "Enter", { mod: true });
    });

    await getElementByText(CONTENT);

    const userMessages = store
      .getState()
      .session.history.filter((entry) => entry.message.role === "user");
    expect(userMessages.length).toBe(1);
  });

  it("Alt + Enter は送信しない", async () => {
    const { ideMessenger, store } = await renderWithProviders(<Chat />);
    const NOT_EXPECTED = "Should not appear";

    await act(async () => {
      addAndSelectMockLlm(store, ideMessenger);
    });

    const editor = await getMainEditor();
    ideMessenger.chatResponse = [{ role: "assistant", content: NOT_EXPECTED }];

    await act(async () => {
      editor.commands.insertContent("alt enter input");
    });

    await act(async () => {
      pressKey(editor, "Enter", { alt: true });
    });

    // 反転送信は廃止済みのため送信されない
    expect(store.getState().session.history.length).toBe(0);
    expect(screen.queryByText(NOT_EXPECTED)).not.toBeInTheDocument();
  });

  it("入力ツールバーは反転送信の案内ではなく ⏎ 改行 を案内する", async () => {
    await renderWithProviders(<Chat />);

    await getElementByTestId("input-newline-hint");
    expect(screen.queryAllByText(/アクティブファイル/)).toHaveLength(0);
  });
});

describe("エンターで送信設定をオンにした場合のキー割り当て", () => {
  async function renderWithEnterToSend() {
    const { ideMessenger, store } = await renderWithProviders(<Chat />);

    await act(async () => {
      addAndSelectMockLlm(store, ideMessenger);
      triggerConfigUpdate({
        store,
        ideMessenger,
        editConfig(current) {
          current.ui = { ...current.ui, enterToSend: true };
          return current;
        },
      });
    });

    const editor = await getMainEditor();
    return { ideMessenger, store, editor };
  }

  it("単独の Enter で送信される", async () => {
    const { ideMessenger, store, editor } = await renderWithEnterToSend();
    const CONTENT = "Expected response";
    const INPUT = "Enter to send";

    ideMessenger.chatResponse = [{ role: "assistant", content: CONTENT }];

    await act(async () => {
      editor.commands.insertContent(INPUT);
    });

    await act(async () => {
      pressKey(editor, "Enter");
    });

    await getElementByText(CONTENT);

    const userMessages = store
      .getState()
      .session.history.filter((entry) => entry.message.role === "user");
    expect(userMessages.length).toBe(1);
  });

  it("Shift + Enter は送信ではなく改行になる", async () => {
    const { store, editor } = await renderWithEnterToSend();

    await act(async () => {
      editor.commands.insertContent("first line");
    });

    await act(async () => {
      pressKey(editor, "Enter", { shift: true });
    });

    expect(getParagraphTexts(editor)).toEqual(["first line", ""]);
    expect(store.getState().session.history.length).toBe(0);
  });

  it("Mod + Enter も引き続き送信される", async () => {
    const { ideMessenger, store, editor } = await renderWithEnterToSend();
    const CONTENT = "Expected response";
    const INPUT = "Mod enter still sends";

    ideMessenger.chatResponse = [{ role: "assistant", content: CONTENT }];

    await act(async () => {
      editor.commands.insertContent(INPUT);
    });

    await act(async () => {
      pressKey(editor, "Enter", { mod: true });
    });

    await getElementByText(CONTENT);

    const userMessages = store
      .getState()
      .session.history.filter((entry) => entry.message.role === "user");
    expect(userMessages.length).toBe(1);
  });
});
