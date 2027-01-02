// File name: PlainTextPaste.ts
// © 2026 Schwarzemona All rights reserved.

import { Extension } from "@tiptap/core";
import { Fragment, Slice } from "@tiptap/pm/model";
import { Plugin } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

/**
 * Inserts the given text into the view as plain text.
 *
 * Newlines are converted into separate paragraphs. Using an open-ended slice
 * (Slice.maxOpen) lets the first/last paragraphs merge with the surrounding
 * blocks at the selection, mirroring ProseMirror's own paste behavior.
 */
export function insertPlainText(view: EditorView, text: string): void {
  const { schema } = view.state;

  const paragraphs = text
    .split(/\r?\n/)
    .map((line) =>
      schema.nodes.paragraph.createAndFill(
        null,
        line.length > 0 ? schema.text(line) : null,
      ),
    )
    .filter((node): node is NonNullable<typeof node> => node !== null);

  if (paragraphs.length === 0) {
    return;
  }

  const slice = Slice.maxOpen(Fragment.from(paragraphs));
  view.dispatch(view.state.tr.replaceSelection(slice));
}

/**
 * Makes every text paste plain-text-only.
 *
 * All paste events that carry a `text/plain` representation are handled here
 * (inserted verbatim, without HTML parsing), regardless of how they were
 * triggered (Ctrl+V, execCommand fallback, native context-menu paste, etc.).
 *
 * Image-only pastes have no `text/plain` representation and fall through to
 * the Image extension's own paste plugin, so image pasting keeps working.
 */
export const PlainTextPaste = Extension.create({
  name: "plainTextPaste",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          handleDOMEvents: {
            paste(view, event) {
              const text = event.clipboardData?.getData("text/plain");
              if (text === undefined || text === "") {
                // No plain-text representation (e.g. image clipboard):
                // leave it to the other paste handlers.
                return false;
              }

              event.preventDefault();
              insertPlainText(view, text);
              return true;
            },
          },
        },
      }),
    ];
  },
});
