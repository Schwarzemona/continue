// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import {
  TextEditor,
  VSBrowser,
  WebElement,
  WebView,
  Workbench,
} from "vscode-extension-tester";

import { EditSelectors } from "../selectors/Edit.selectors";
import { GUISelectors } from "../selectors/GUI.selectors";
import { TestUtils } from "../TestUtils";
import { GUIActions } from "./GUI.actions";

export class EditActions {
  static async invokeEditShortcut(editor: TextEditor) {
    await editor.focus();
    await new Workbench().executeCommand("continue.focusEdit");
  }

  /**
   * focusEdit は webview 側で非同期に編集モードへ遷移するため、遷移完了の確
   * 認なしに送信するとメッセージがチャットへ流れ込む。さらに最初の focusEdit
   * は選択喪失や codeToEdit の往復失敗で取り消される経路があるため、マーカー
   * 不在時は再選択+再実行で復旧する。確定済みの編集モード入力要素を返す。
   */
  static async enterEditModeWithRetry({
    editor,
    originalText,
    attempts = 3,
    pollTimeout = 8_000,
  }: {
    editor: TextEditor;
    originalText: string;
    attempts?: number;
    pollTimeout?: number;
  }): Promise<{ view: WebView; input: WebElement }> {
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        const { view } = await GUIActions.switchToReactIframe();
        const input = await TestUtils.waitForSuccess(
          async () => {
            let element: WebElement;
            try {
              element = await GUISelectors.getEditModeInputField(view);
            } catch {
              // data-in-edit を含まないバンドルの場合、EditToolbar で
              // 編集モードを検知するフォールバックを使う
              await GUISelectors.getEditToolbarBackLink(view);
              console.log("Edit mode detected via EditToolbar fallback");
              element = await GUISelectors.getMessageInputFieldAtIndex(view, 0);
            }
            if (!(await element.isDisplayed())) {
              throw new Error("Edit mode input is not displayed");
            }
            return element;
          },
          pollTimeout,
          250,
        );
        return { view, input };
      } catch (error) {
        console.log(
          `Edit mode not active (attempt ${attempt}/${attempts}):`,
          error,
        );
        if (attempt < attempts) {
          // VS Code 側操作は workbench コンテキストで行う必要がある
          await VSBrowser.instance.driver.switchTo().defaultContent();
          await TestUtils.selectTextWithRetry(editor, originalText, 5_000);
          await EditActions.invokeEditShortcut(editor);
        }
      }
    }

    await EditActions.logEditModeDiagnostics();
    throw new Error(
      `Edit mode did not activate after ${attempts} focusEdit attempts`,
    );
  }

  /**
   * 失敗時に DOM の事実を logs へ残す。data-in-edit が 0 件なら GUI バンドル
   * 旧版、>0 だが active 0 件なら編集モード遷移自体の失敗を意味する。
   */
  private static async logEditModeDiagnostics(): Promise<void> {
    const driver = VSBrowser.instance.driver;
    try {
      await GUIActions.switchToReactIframe();
      const info = await driver.executeScript(`
        return JSON.stringify({
          inEditMarkers: document.querySelectorAll("[data-in-edit]").length,
          activeEditMarkers: document.querySelectorAll("[data-in-edit='true']")
            .length,
          tiptapInputs: document.querySelectorAll(".tiptap").length,
        });
      `);
      console.log("Edit mode DOM diagnostics:", info);
    } catch (error) {
      console.log("Edit mode DOM diagnostics unavailable:", error);
    }
  }

  static async acceptEditInGUI(view: WebView): Promise<void> {
    await TestUtils.waitForSuccess(async () =>
      (await EditSelectors.getEditAcceptButton(view)).click(),
    );
    await view.switchBack();
  }

  static async rejectEditInGUI(view: WebView): Promise<void> {
    await TestUtils.waitForSuccess(async () =>
      (await EditSelectors.getEditRejectButton(view)).click(),
    );
    await view.switchBack();
  }

  static async acceptEditWithCodeLens(editor: TextEditor): Promise<void> {
    const acceptCodeLens = await editor.getCodeLens("承認");
    await acceptCodeLens?.click();
  }

  static async rejectEditWithCodeLens(editor: TextEditor): Promise<void> {
    const rejectCodeLens = await editor.getCodeLens("却下");
    await rejectCodeLens?.click();
  }
}
