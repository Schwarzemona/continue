// File name: handleMetaKeyIssues.test.ts
// © 2026 Schwarzemona All rights reserved.

import { Editor } from "@tiptap/core";
import Document from "@tiptap/extension-document";
import Paragraph from "@tiptap/extension-paragraph";
import Text from "@tiptap/extension-text";
import type { KeyboardEvent } from "react";
import { vi } from "vitest";
import { handleVSCMetaKeyIssues } from "./handleMetaKeyIssues";

type MockKeyboardEvent = {
  key: string;
  shiftKey: boolean;
  preventDefault: () => void;
  stopPropagation: () => void;
};

function createEditor(content: string): Editor {
  return new Editor({
    extensions: [Document, Paragraph, Text],
    content,
  });
}

function createKeyboardEvent(key: string, shiftKey = false): MockKeyboardEvent {
  return {
    key,
    shiftKey,
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
  };
}

function mockClipboardWriteText() {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  });
  return writeText;
}

function restoreClipboard(clipboard: Clipboard): void {
  Object.defineProperty(navigator, "clipboard", {
    value: clipboard,
    configurable: true,
  });
}

test("handleVSCMetaKeyIssues copies selected text with paragraph separators", async () => {
  const originalClipboard = navigator.clipboard;
  const editor = createEditor("<p>one</p><p>two</p>");
  const writeText = mockClipboardWriteText();
  const event = createKeyboardEvent("c");

  try {
    editor.commands.selectAll();

    await handleVSCMetaKeyIssues(event as unknown as KeyboardEvent, editor);

    expect(writeText).toHaveBeenCalledWith("one\ntwo");
    expect(event.preventDefault).toHaveBeenCalled();
    expect(event.stopPropagation).toHaveBeenCalled();
  } finally {
    editor.destroy();
    restoreClipboard(originalClipboard);
  }
});

test("handleVSCMetaKeyIssues handles uppercase C from Caps Lock", async () => {
  const originalClipboard = navigator.clipboard;
  const editor = createEditor("<p>selected</p>");
  const writeText = mockClipboardWriteText();
  const event = createKeyboardEvent("C");

  try {
    editor.commands.selectAll();

    await handleVSCMetaKeyIssues(event as unknown as KeyboardEvent, editor);

    expect(writeText).toHaveBeenCalledWith("selected");
    expect(event.preventDefault).toHaveBeenCalled();
  } finally {
    editor.destroy();
    restoreClipboard(originalClipboard);
  }
});

test("handleVSCMetaKeyIssues does not intercept copy without selection", async () => {
  const originalClipboard = navigator.clipboard;
  const editor = createEditor("<p>keep</p>");
  const writeText = mockClipboardWriteText();
  const event = createKeyboardEvent("c");

  try {
    editor.commands.setTextSelection(1);

    await handleVSCMetaKeyIssues(event as unknown as KeyboardEvent, editor);

    expect(writeText).not.toHaveBeenCalled();
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(event.stopPropagation).not.toHaveBeenCalled();
  } finally {
    editor.destroy();
    restoreClipboard(originalClipboard);
  }
});

test("handleVSCMetaKeyIssues does not intercept shifted copy", async () => {
  const originalClipboard = navigator.clipboard;
  const editor = createEditor("<p>one</p><p>two</p>");
  const writeText = mockClipboardWriteText();
  const event = createKeyboardEvent("C", true);

  try {
    editor.commands.selectAll();

    await handleVSCMetaKeyIssues(event as unknown as KeyboardEvent, editor);

    expect(writeText).not.toHaveBeenCalled();
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(event.stopPropagation).not.toHaveBeenCalled();
  } finally {
    editor.destroy();
    restoreClipboard(originalClipboard);
  }
});
