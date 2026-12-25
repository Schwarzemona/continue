// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { expect } from "chai";
import {
  EditorView,
  InputBox,
  Key,
  TextEditor,
  VSBrowser,
  WebDriver,
  WebElement,
  WebView,
  Workbench,
} from "vscode-extension-tester";

import { GlobalActions } from "../actions/Global.actions";
import { GUIActions } from "../actions/GUI.actions";
import { KeyboardShortcutsActions } from "../actions/KeyboardShortcuts.actions";
import { DEFAULT_TIMEOUT } from "../constants";
import { GUISelectors } from "../selectors/GUI.selectors";
import { TestUtils } from "../TestUtils";

describe("Keyboard Shortcuts", () => {
  let driver: WebDriver;
  let editor: TextEditor;
  let view: WebView;

  before(async function () {
    this.timeout(DEFAULT_TIMEOUT.XL);
    await GUIActions.moveContinueToSidebar(VSBrowser.instance.driver);
    await GlobalActions.disableNextEdit();
  });

  beforeEach(async function () {
    this.timeout(DEFAULT_TIMEOUT.XL);

    await TestUtils.waitForSuccess(async () => {
      await new Workbench().executeCommand("Create: New File...");
      await (
        await InputBox.create(DEFAULT_TIMEOUT.MD)
      ).selectQuickPick("Text File");
    });

    driver = VSBrowser.instance.driver;

    editor = (await new EditorView().openEditor("Untitled-1")) as TextEditor;
  });

  afterEach(async function () {
    this.timeout(DEFAULT_TIMEOUT.XXLP);
    await cleanupChat();
    await view.switchBack();
    await editor.clearText();
    await new EditorView().closeAllEditors();
  });

  async function isInputFocused(): Promise<boolean> {
    const focused = await driver.executeScript(
      "return !!(document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('tiptap'))",
    );
    return !!focused;
  }

  async function ensureInputFocused(): Promise<void> {
    await TestUtils.waitForSuccess(async () => {
      const textInput = await GUISelectors.getMessageInputFieldAtIndex(view, 0);
      await textInput.click();
      await TestUtils.waitForTimeout(DEFAULT_TIMEOUT.XS);
      if (!(await isInputFocused())) {
        throw new Error("Continue input is not focused yet");
      }
    }, DEFAULT_TIMEOUT.MD);
  }

  /**
   * ProseMirror bundles input transactions into undo events by timing and
   * adjacency (newGroupDelay), so how much a single Ctrl+Z reverts depends on
   * how the input happened to be grouped in that particular run, and CI load
   * shifts those boundaries. Pressing the shortcut until the input reaches the
   * expected text keeps the assertions independent of the grouping, and also
   * tolerates a modifier key press being swallowed by the workbench.
   */
  async function pressShortcutUntilText(
    chatInput: WebElement,
    chord: string,
    expected: string,
  ): Promise<void> {
    const deadline = Date.now() + DEFAULT_TIMEOUT.SM;
    const seen: string[] = [];
    while (Date.now() < deadline) {
      const text = await chatInput.getText();
      if (text === expected) {
        return;
      }
      seen.push(text);
      // Undo only ever shortens the text and redo only ever restores it, so
      // the expected text must stay on the current text's prefix path. If it
      // does not, the shortcut has already stepped past the expected state.
      if (!text.startsWith(expected) && !expected.startsWith(text)) {
        throw new Error(
          `Undo/redo stepped past "${expected}" (current: "${text}", seen: ${JSON.stringify(seen)})`,
        );
      }
      await chatInput.sendKeys(chord);
      await TestUtils.waitForTimeout(200);
    }
    throw new Error(
      `Chat input never became "${expected}" (seen: ${JSON.stringify(seen)})`,
    );
  }

  async function cleanupChat(chatInput?: WebElement) {
    try {
      if (!chatInput) {
        chatInput = await TestUtils.waitForSuccess(async () => {
          return GUISelectors.getMessageInputFieldAtIndex(view, 0);
        });
      }
      if (
        chatInput &&
        (await chatInput.isDisplayed()) &&
        (await chatInput.isEnabled())
      ) {
        await chatInput.clear();
      }
    } catch (e) {
      console.error(`Failed to clear chat: ${e}`);
    }
  }

  it("Should correctly undo and redo using keyboard shortcuts when writing a chat message", async () => {
    await GUIActions.executeFocusContinueInputShortcut(driver);
    ({ view } = await GUIActions.switchToReactIframe());
    const chatInput = await TestUtils.waitForSuccess(async () => {
      return GUISelectors.getMessageInputFieldAtIndex(view, 0);
    });

    await chatInput.sendKeys("HELLO ");
    await TestUtils.waitForTimeout(DEFAULT_TIMEOUT.XS);

    await chatInput.sendKeys("WORLD ");
    await TestUtils.waitForTimeout(DEFAULT_TIMEOUT.XS);

    await chatInput.sendKeys("HELLO ");
    await TestUtils.waitForTimeout(DEFAULT_TIMEOUT.XS);

    await chatInput.sendKeys("CONTINUE");
    await TestUtils.waitForTimeout(DEFAULT_TIMEOUT.XS);

    const undoChord = TestUtils.osControlKey + "z";
    const redoChord = Key.SHIFT + TestUtils.osControlKey + "z";

    await pressShortcutUntilText(chatInput, undoChord, "HELLO WORLD");
    await pressShortcutUntilText(chatInput, undoChord, "");
    await pressShortcutUntilText(chatInput, redoChord, "HELLO");
    await pressShortcutUntilText(chatInput, redoChord, "HELLO WORLD");
    await pressShortcutUntilText(chatInput, redoChord, "HELLO WORLD HELLO");
    await pressShortcutUntilText(
      chatInput,
      redoChord,
      "HELLO WORLD HELLO CONTINUE",
    );
  }).timeout(DEFAULT_TIMEOUT.XL);

  it("Should not create a code block when Cmd+L is pressed on an empty document", async () => {
    expect((await editor.getText()).trim()).to.equal("");

    await GUIActions.executeFocusContinueInputShortcut(driver);

    ({ view } = await GUIActions.switchToReactIframe());

    await TestUtils.expectNoElement(async () => {
      return GUISelectors.getInputBoxCodeBlockAtIndex(view, 0);
    }, DEFAULT_TIMEOUT.XS);
    await GUIActions.executeFocusContinueInputShortcut(driver);
  }).timeout(DEFAULT_TIMEOUT.XL);

  it("Fresh VS Code window → sidebar closed → cmd+L with no code highlighted → opens sidebar and focuses input", async () => {
    await GUIActions.executeFocusContinueInputShortcut(driver);
    ({ view } = await GUIActions.switchToReactIframe());
    const textInput = await TestUtils.waitForSuccess(() =>
      GUISelectors.getMessageInputFieldAtIndex(view, 0),
    );
    await ensureInputFocused();
    expect(await isInputFocused()).to.equal(true);
    expect(await textInput.isDisplayed()).to.equal(true);
  }).timeout(DEFAULT_TIMEOUT.XL);

  it("Send a message → focus code editor (not sidebar) → cmd+L → should focus sidebar and start a new session", async () => {
    await GUIActions.executeFocusContinueInputShortcut(driver);
    ({ view } = await GUIActions.switchToReactIframe());

    const { userMessage: userMessage0 } = TestUtils.generateTestMessagePair(0);

    await GUIActions.sendMessage({
      view,
      message: userMessage0,
      inputFieldIndex: 0,
    });

    await view.switchBack();

    KeyboardShortcutsActions.HACK__typeWithSelect(editor, "hello");

    await TestUtils.waitForTimeout(DEFAULT_TIMEOUT.XS);

    await GUIActions.executeFocusContinueInputShortcut(driver);

    ({ view } = await GUIActions.switchToReactIframe());

    await TestUtils.waitForTimeout(DEFAULT_TIMEOUT.XS);

    const textInput = await TestUtils.waitForSuccess(() =>
      GUISelectors.getMessageInputFieldAtIndex(view, 0),
    );
    expect(await textInput.isDisplayed()).to.equal(true);
  }).timeout(DEFAULT_TIMEOUT.XL);

  it("Should create a code block when Cmd+L is pressed with text highlighted", async () => {
    const text = "Hello, world!";

    await editor.setText(text);
    await TestUtils.selectTextWithRetry(editor, text);

    await GUIActions.executeFocusContinueInputShortcut(driver);

    ({ view } = await GUIActions.switchToReactIframe());

    const codeBlock = await TestUtils.waitForSuccess(() =>
      GUISelectors.getInputBoxCodeBlockAtIndex(view, 0),
    );
    const codeblockContent = await codeBlock.getAttribute(
      "data-codeblockcontent",
    );

    expect(codeblockContent).to.equal(text);

    await GUIActions.executeFocusContinueInputShortcut(driver);
  }).timeout(DEFAULT_TIMEOUT.XL);

  // the below 2 skips are skipped because some behaviour from https://github.com/continuedev/continue/pull/6711 was reverted
  it.skip("Should create a code block with the whole file when Cmd+L is pressed on an empty line", async () => {
    const text = "Hello,\n\n\nworld!";

    await editor.setText(text);
    await editor.moveCursor(2, 1); //Move cursor to an empty line

    await GUIActions.executeFocusContinueInputShortcut(driver);

    ({ view } = await GUIActions.switchToReactIframe());

    const codeBlock = await TestUtils.waitForSuccess(() =>
      GUISelectors.getInputBoxCodeBlockAtIndex(view, 0),
    );
    const codeblockContent = await codeBlock.getAttribute(
      "data-codeblockcontent",
    );

    expect(codeblockContent).to.equal(text);
  });

  it.skip(
    "Should create a code block when Cmd+L is pressed on a non-empty line",
    async () => {
      const text = "Hello, world!";

      await editor.setText(text);
      await editor.moveCursor(1, 7); //Move cursor to the 1st space

      await GUIActions.executeFocusContinueInputShortcut(driver);

      ({ view } = await GUIActions.switchToReactIframe());

      const codeBlock = await TestUtils.waitForSuccess(() =>
        GUISelectors.getInputBoxCodeBlockAtIndex(view, 0),
      );
      const codeblockContent = await codeBlock.getAttribute(
        "data-codeblockcontent",
      );

      expect(codeblockContent).to.equal(text);
    },
  ).timeout(DEFAULT_TIMEOUT.XL);
});
