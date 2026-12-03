// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import {
  LLMInteractionCancel,
  LLMInteractionError,
  LLMInteractionSuccess,
} from "core";
import Expander from "./Expander";
import Message from "./Message";

export interface StartProps {
  item: LLMInteractionSuccess | LLMInteractionError | LLMInteractionCancel;
}

export default function Start({ item }: StartProps) {
  //  <div className="border-0 border-b-2 border-solid border-[color:var(--vscode-panel-border)]">
  switch (item.kind) {
    case "success":
      return <></>;
    case "error":
      return (
        <div>
          <span className="text-[color:var(--vscode-statusBarItem-errorForeground) m-0.5 inline-block rounded-sm bg-[color:var(--vscode-statusBarItem-errorBackground)] p-0.5">
            エラー
          </span>
          {item.message}
        </div>
      );
      break;
    case "cancel":
      return (
        <div>
          <span className="text-[color:var(--vscode-statusBarItem-warningForeground) m-0.5 inline-block rounded-sm bg-[color:var(--vscode-statusBarItem-warningBackground)] p-0.5">
            キャンセル
          </span>
        </div>
      );
  }
}
