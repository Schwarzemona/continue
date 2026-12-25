// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { expect } from "chai";
import {
  CodeLens,
  Key,
  TextEditor,
  VSBrowser,
  WebView,
} from "vscode-extension-tester";

import { EditActions } from "../actions/Edit.actions";
import { GlobalActions } from "../actions/Global.actions";
import { GUIActions } from "../actions/GUI.actions";
import { DEFAULT_TIMEOUT } from "../constants";
import { GUISelectors } from "../selectors/GUI.selectors";
import { TestUtils } from "../TestUtils";

describe("Edit Test", () => {
  let view: WebView;
  let editor: TextEditor;
  let originalEditorText = "Hello world!";
  let { userMessage, llmResponse } = TestUtils.generateTestMessagePair();

  before(async function () {
    this.timeout(DEFAULT_TIMEOUT.XL);
    await GUIActions.moveContinueToSidebar(VSBrowser.instance.driver);
    await GlobalActions.openTestWorkspace();
    ({ editor } = await GlobalActions.createAndOpenNewTextFile());
    await GlobalActions.disableNextEdit();
  });

  beforeEach(async function () {
    this.timeout(DEFAULT_TIMEOUT.XXL);

    await GUIActions.toggleGui();
    await VSBrowser.instance.driver.actions().sendKeys(Key.ESCAPE).perform();
    await TestUtils.waitForTimeout(DEFAULT_TIMEOUT.XS);

    await GlobalActions.clearAllNotifications();
    await TestUtils.waitForSuccess(async () => {
      await editor.setText(originalEditorText);
      const text = await editor.getText();
      expect(text).to.include(originalEditorText);
    }, DEFAULT_TIMEOUT.MD);
    await TestUtils.selectTextWithRetry(editor, originalEditorText);

    await EditActions.invokeEditShortcut(editor);

    ({ view } = await GUIActions.switchToReactIframe());
    // focusEdit は webview 側で非同期に編集モードへ遷移するため、チャット入力欄の
    // 表示だけを待ってもモード切替に間に合わないことがある。編集モード固有の
    // マーカー(data-in-edit)が出るまで待ってから送信しないと、メッセージが
    // チャットとして送信され、エディターへ反映されずに失敗する。
    const editInput = await TestUtils.waitForSuccess(async () => {
      const input = await GUISelectors.getEditModeInputField(view);
      if (!(await input.isDisplayed())) {
        throw new Error("Edit mode input is not displayed");
      }
      return input;
    }, DEFAULT_TIMEOUT.MD);

    await GUIActions.sendMessage({
      view,
      message: userMessage,
      inputFieldIndex: 0,
      input: editInput,
    });

    await view.switchBack();

    await TestUtils.waitForSuccess(async () => {
      const editorText = await editor.getText();
      expect(editorText).to.include(llmResponse);
    }, DEFAULT_TIMEOUT.MD);
  });

  afterEach(async function () {
    this.timeout(DEFAULT_TIMEOUT.XL);

    await editor.focus();
    await editor.clearText();

    ({ view } = await GUIActions.switchToReactIframe());

    const tipTapEditor = await GUISelectors.getMessageInputFieldAtIndex(
      view,
      0,
    );
    await tipTapEditor.clear();
    await view.switchBack();
  });

  async function getCodeLensWithRetry(editor: TextEditor, text: string) {
    let codeLens: CodeLens | undefined;
    await TestUtils.waitForSuccess(async () => {
      codeLens = await editor.getCodeLens(text);
      expect(codeLens).to.not.be.undefined;
    }, DEFAULT_TIMEOUT.MD);
    return codeLens;
  }

  it("Accepts an Edit in the GUI", async () => {
    ({ view } = await GUIActions.switchToReactIframe());

    await EditActions.acceptEditInGUI(view);

    await view.switchBack();

    await TestUtils.waitForSuccess(async () => {
      const editorText = await editor.getText();

      expect(
        !editorText.includes(originalEditorText) &&
          editorText.includes(llmResponse),
      ).to.be.true;
    }, DEFAULT_TIMEOUT.SM);
  }).timeout(DEFAULT_TIMEOUT.XL);

  it("Rejects an Edit in the GUI", async () => {
    ({ view } = await GUIActions.switchToReactIframe());

    await EditActions.rejectEditInGUI(view);

    await view.switchBack();

    await TestUtils.waitForSuccess(async () => {
      const editorText = await editor.getText();

      expect(
        editorText.includes(originalEditorText) &&
          !editorText.includes(llmResponse),
      ).to.be.true;
    }, DEFAULT_TIMEOUT.SM);
  }).timeout(DEFAULT_TIMEOUT.XL);

  it("Accepts an Edit using CodeLens buttons", async () => {
    const acceptCodeLens = await getCodeLensWithRetry(editor, "承認");
    await acceptCodeLens?.click();

    await TestUtils.waitForSuccess(async () => {
      const editorText = await editor.getText();

      expect(
        !editorText.includes(originalEditorText) &&
          editorText.includes(llmResponse),
      ).to.be.true;
    }, DEFAULT_TIMEOUT.SM);
  }).timeout(DEFAULT_TIMEOUT.XL);

  it("Rejects an Edit using CodeLens buttons", async () => {
    const rejectCodeLens = await getCodeLensWithRetry(editor, "却下");
    await rejectCodeLens?.click();

    await TestUtils.waitForSuccess(async () => {
      const editorText = await editor.getText();

      expect(
        editorText.includes(originalEditorText) &&
          !editorText.includes(llmResponse),
      ).to.be.true;
    }, DEFAULT_TIMEOUT.SM);
  }).timeout(DEFAULT_TIMEOUT.XL);
});
