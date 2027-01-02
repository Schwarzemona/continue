// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import * as vscode from "vscode";

import type { VsCodeIde } from "../VsCodeIde";
import type { VsCodeWebviewProtocol } from "../webviewProtocol";

export const threadStopped = new Map<number, boolean>();
// Arrays has better perf but you probably won't have thousands of threads in a single debug session

// Debug Adapter Protocol のメッセージは外部（デバッグアダプタ）由来で型が保証されないため、
// unknown で受けて必要なフィールドだけを検証する。
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function registerDebugTracker(
  webviewProtocol: VsCodeWebviewProtocol,
  _ide: VsCodeIde,
) {
  vscode.debug.registerDebugAdapterTrackerFactory("*", {
    createDebugAdapterTracker(_session: vscode.DebugSession) {
      const updateThreads = () => {
        void webviewProtocol.request("refreshSubmenuItems", {
          providers: ["debugger"],
        });
      };

      return {
        onWillStopSession() {
          threadStopped.clear();
          updateThreads();
        },
        onDidSendMessage(message: unknown) {
          if (!isRecord(message) || message.type !== "event") {
            return;
          }

          switch (message.event) {
            case "continued":
            case "stopped": {
              const body = isRecord(message.body) ? message.body : undefined;
              if (typeof body?.threadId !== "undefined") {
                threadStopped.set(
                  Number(body.threadId),
                  message.event === "stopped",
                );
              }

              if (body?.allThreadsStopped === true) {
                threadStopped.forEach((_, key) => threadStopped.set(key, true));
              }

              if (body?.allThreadsContinued === true) {
                threadStopped.forEach((_, key) =>
                  threadStopped.set(key, false),
                );
              }

              updateThreads();
              break;
            }

            case "thread": {
              const body = isRecord(message.body) ? message.body : undefined;
              if (body?.reason === "exited") {
                threadStopped.delete(Number(body.threadId));
              } else if (body?.reason === "started") {
                threadStopped.set(Number(body.threadId), false);
              }
              // somehow the threadId does not respect the specification in my vscodium (debugging C++)
              // expecting a number but got a string instead
              break;
            }

            default:
              break;
          }
        },
      };
    },
  });
}
