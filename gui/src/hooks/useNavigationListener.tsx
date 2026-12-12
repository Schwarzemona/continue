// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ToWebviewProtocol } from "core/protocol";
import { useLocation, useNavigate } from "react-router-dom";
import { v4 as uuidv4 } from "uuid";
import { ROUTES } from "../util/navigation";
import { useWebviewListener } from "./useWebviewListener";

const openGUITypes: (keyof ToWebviewProtocol)[] = [
  "highlightedCode",
  "focusContinueInput",
  "focusContinueInputWithoutClear",
  "newSession",
];

const CHAT_PATHS = new Set([ROUTES.HOME, ROUTES.HOME_INDEX]);

export const useNavigationListener = () => {
  const navigate = useNavigate();
  const location = useLocation();

  for (const messageType of openGUITypes) {
    useWebviewListener(
      messageType,
      async (data) => {
        // 既にチャットページにいる場合は遷移不要（keep-aliveで常にマウントされているため）
        if (CHAT_PATHS.has(location.pathname)) {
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
