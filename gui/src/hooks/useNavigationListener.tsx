// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ToWebviewProtocol } from "core/protocol";
import { useLocation, useNavigate } from "react-router-dom";
import { v4 as uuidv4 } from "uuid";
import { isChatVisiblePath } from "../util/navigation";
import { useWebviewListener } from "./useWebviewListener";

const openGUITypes: (keyof ToWebviewProtocol)[] = [
  "highlightedCode",
  "focusContinueInput",
  "focusContinueInputWithoutClear",
  "newSession",
];

export const useNavigationListener = () => {
  const navigate = useNavigate();
  const location = useLocation();

  for (const messageType of openGUITypes) {
    useWebviewListener(
      messageType,
      async (data) => {
        // 既に会話欄(設定パネル併存を含む)が表示されている場合は遷移不要
        if (isChatVisiblePath(location.pathname)) {
          return;
        }
        void navigate("/");
        setTimeout(() => {
          window.postMessage(
            {
              messageType,
              data,
              messageId: uuidv4(),
            },
            "*",
          );
        }, 200);
      },
      [navigate, location.pathname],
    );
  }
};
