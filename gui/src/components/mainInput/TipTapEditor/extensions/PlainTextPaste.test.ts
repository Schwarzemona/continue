// File name: PlainTextPaste.test.ts
// © 2026 Schwarzemona All rights reserved.

import { Editor } from "@tiptap/core";
import Document from "@tiptap/extension-document";
import Paragraph from "@tiptap/extension-paragraph";
import Text from "@tiptap/extension-text";
import { describe, expect, it } from "vitest";
import { insertPlainText, PlainTextPaste } from "./PlainTextPaste";

function createTestEditor(content: string, withPasteExtension = false): Editor {
  return new Editor({
    extensions: [
      Document,
      Paragraph,
      Text,
      ...(withPasteExtension ? [PlainTextPaste] : []),
    ],
    content: `<p>${content}</p>`,
  });
}

function getParagraphTexts(editor: Editor): string[] {
  const texts: string[] = [];
  editor.state.doc.forEach((node) => texts.push(node.textContent));
  return texts;
}

/**
 * Runs the plugin's paste DOM handler with a synthetic event, since jsdom
 * does not provide real ClipboardEvent/clipboardData.
 */
function runPasteHandler(
  editor: Editor,
  flavors: { plain?: string; html?: string },
): boolean {
  const event = new Event("paste");
  Object.defineProperty(event, "clipboardData", {
    value: {
      getData: (type: string) =>
        type === "text/plain"
          ? (flavors.plain ?? "")
          : type === "text/html"
            ? (flavors.html ?? "")
            : "",
    },
  });

  const handled = editor.view.someProp("handleDOMEvents", (handlers) =>
    handlers.paste?.(editor.view, event as unknown as ClipboardEvent),
  );
  return handled === true;
}

describe("insertPlainText", () => {
  it("inserts a single line as plain text at the cursor", () => {
    const editor = createTestEditor("ab");
    editor.commands.setTextSelection(2); // "a|b"

    insertPlainText(editor.view, "X");

    expect(editor.getText()).toBe("aXb");
    editor.destroy();
  });

  it("converts newlines into separate paragraphs", () => {
    const editor = createTestEditor("start");
    editor.commands.setTextSelection(1); // "|start"

    insertPlainText(editor.view, "line1\nline2\nline3");

    expect(getParagraphTexts(editor)).toEqual(["line1", "line2", "line3start"]);
    editor.destroy();
  });

  it("merges the first and last lines with the surrounding paragraph", () => {
    const editor = createTestEditor("ab");
    editor.commands.setTextSelection(2); // "a|b"

    insertPlainText(editor.view, "X\nY");

    expect(getParagraphTexts(editor)).toEqual(["aX", "Yb"]);
    editor.destroy();
  });

  it("handles Windows-style CRLF line endings", () => {
    const editor = createTestEditor("");
    editor.commands.setTextSelection(1);

    insertPlainText(editor.view, "one\r\ntwo");

    expect(getParagraphTexts(editor)).toEqual(["one", "two"]);
    editor.destroy();
  });

  it("does not modify the document for empty text", () => {
    const editor = createTestEditor("keep");
    const before = editor.getJSON();

    insertPlainText(editor.view, "");

    expect(editor.getJSON()).toEqual(before);
    editor.destroy();
  });
});

describe("PlainTextPaste", () => {
  it("intercepts every text paste and inserts it as plain text", () => {
    const editor = createTestEditor("keep", true);
    editor.commands.setTextSelection(1); // "|keep"

    const handled = runPasteHandler(editor, { plain: "pasted" });

    expect(handled).toBe(true);
    expect(getParagraphTexts(editor)).toEqual(["pastedkeep"]);
    editor.destroy();
  });

  it("ignores the HTML flavor of the clipboard", () => {
    const editor = createTestEditor("", true);
    editor.commands.setTextSelection(1);

    runPasteHandler(editor, {
      plain: "bold text",
      html: "<h1>bold</h1><p>text</p>",
    });

    expect(getParagraphTexts(editor)).toEqual(["bold text"]);
    editor.destroy();
  });

  it("preserves multi-line pastes as paragraphs", () => {
    const editor = createTestEditor("", true);
    editor.commands.setTextSelection(1);

    runPasteHandler(editor, { plain: "first\nsecond\nthird" });

    expect(getParagraphTexts(editor)).toEqual(["first", "second", "third"]);
    editor.destroy();
  });

  it("falls through to other handlers when no plain text is available", () => {
    const editor = createTestEditor("keep", true);
    editor.commands.setTextSelection(1);

    // e.g. an image on the clipboard: text/plain is empty
    const handled = runPasteHandler(editor, { html: "<img src='x.png'>" });

    expect(handled).toBe(false);
    expect(getParagraphTexts(editor)).toEqual(["keep"]);
    editor.destroy();
  });
});
