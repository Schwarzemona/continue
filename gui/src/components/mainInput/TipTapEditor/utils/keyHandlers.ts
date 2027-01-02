// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { Editor } from "@tiptap/react";
import type { KeyboardEvent } from "react";
import { isMetaEquivalentKeyPressed } from "../../../../util";
import { handleVSCMetaKeyIssues } from "../../util/handleMetaKeyIssues";

// Hook ではない（Hook を呼ばない）ため use 接頭辞を使わない
export function getEditorEventHandlers(options: {
  editor: Editor | null;
  editorFocusedRef: React.RefObject<boolean | undefined>;
}) {
  const { editor, editorFocusedRef } = options;

  /**
   * This handles various issues with meta key actions
   * - In JetBrains, when using OSR in JCEF, there is a bug where using the meta key to
   *   highlight code using arrow keys is not working
   * - In VS Code, while working with .ipynb files there is a problem where copy/paste/cut will affect
   *   the actual notebook cells, even when performing them in our GUI
   *
   *  Currently keydown events for a number of keys are not registering if the
   *  meta/shift key is pressed, for example "x", "c", "v", "z", etc.
   *  Until this is resolved we can't turn on OSR for non-Mac users due to issues
   *  with those key actions.
   */
  const handleKeyDown = async (e: KeyboardEvent<HTMLDivElement>) => {
    if (!editor) {
      return;
    }

    if (editorFocusedRef.current !== true || !isMetaEquivalentKeyPressed(e))
      return;

    await handleVSCMetaKeyIssues(e, editor);
  };

  return { handleKeyDown };
}
