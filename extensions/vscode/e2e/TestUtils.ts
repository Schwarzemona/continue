// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { expect } from "chai";
import { Key, TextEditor } from "vscode-extension-tester";

import { access, constants } from "fs/promises";
import * as path from "path";
import { DEFAULT_TIMEOUT } from "./constants";

export class TestUtils {
  public static CONTINUE_GLOBAL_DIR = process.env.CONTINUE_GLOBAL_DIR ?? "";

  public static getGlobalContextFilePath(): string {
    return path.join(
      TestUtils.CONTINUE_GLOBAL_DIR,
      "index",
      "globalContext.json",
    );
  }

  public static async fileExists(path: string): Promise<boolean> {
    try {
      await access(path, constants.F_OK);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * In many cases it might be more useful to use existing Selenium
   * utilities. For example:
   *
   * await driver.wait(until.elementLocated(By.xpath(xpath)), 5000);
   *
   * There's also 'waitForAttributeValue'.
   */
  public static async waitForSuccess<T>(
    locatorFn: () => Promise<T>,
    timeout: number = DEFAULT_TIMEOUT.MD,
    interval: number = 500,
  ): Promise<T> {
    const startTime = Date.now();
    let lastError: unknown;

    while (Date.now() - startTime < timeout) {
      try {
        const result = await locatorFn();
        return result;
      } catch (e) {
        lastError = e;
        if (Date.now() - startTime >= timeout) {
          throw new Error(
            `Element not found after ${timeout}ms timeout: ${locatorFn}\nLast error: ${e instanceof Error ? e.message : e}`,
          );
        }
      }
      await new Promise((resolve) => setTimeout(resolve, interval));
    }

    throw new Error(
      `Element not found after ${timeout}ms timeout: ${locatorFn}\nLast error: ${lastError instanceof Error ? lastError.message : lastError}`,
    );
  }

  public static async logFailure<T>(locatorFn: () => Promise<T>): Promise<T> {
    try {
      const result = await locatorFn();
      return result;
    } catch (e) {
      throw new Error(`Element not found: ${locatorFn}`);
    }
  }

  public static async expectNoElement<T>(
    locatorFn: () => Promise<T>,
    timeout: number = 1000,
    interval: number = 200,
  ): Promise<void> {
    const startTime = Date.now();
    let elementFound = false;

    while (Date.now() - startTime < timeout) {
      try {
        const element = await locatorFn();
        console.log("ELEMENT", element);
        if (element) {
          elementFound = true;
          break;
        }
      } catch (e) {
        // Continue if there's an error (element not found)
      }
      await new Promise((resolve) => setTimeout(resolve, interval));
    }

    expect(elementFound).to.be.false;
  }

  public static generateTestMessagePair(id: number = 0): {
    userMessage: string;
    llmResponse: string;
  } {
    return {
      userMessage: `TEST_USER_MESSAGE_${id}`,
      llmResponse: `TEST_LLM_RESPONSE_${id}`,
    };
  }

  /**
   * selectText sends Shift+arrow keys to whatever has keyboard focus, so it
   * intermittently fails ("Text selection did not appear") right after the
   * focus was elsewhere (webview toggle, notifications). Refocus the editor
   * and retry the whole selection; it is idempotent, so retrying is safe.
   */
  public static async selectTextWithRetry(
    editor: TextEditor,
    text: string,
    timeout: number = DEFAULT_TIMEOUT.MD,
  ): Promise<void> {
    await TestUtils.waitForSuccess(async () => {
      // A real click transfers both DOM activeElement and VS Code focus to
      // the editor. focus() alone can leave DOM focus stuck on the webview,
      // which silently swallows the keystrokes selectText relies on.
      await editor.click();
      await editor.focus();
      await editor.selectText(text);
      expect(await editor.getSelection()).to.not.be.undefined;
    }, timeout);
  }

  public static waitForTimeout(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  public static get isMacOS(): boolean {
    return process.platform === "darwin";
  }

  public static get osControlKey() {
    return TestUtils.isMacOS ? Key.META : Key.CONTROL;
  }
}
