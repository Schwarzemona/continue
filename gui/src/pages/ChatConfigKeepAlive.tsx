// File name: ChatConfigKeepAlive.tsx
// © 2026 Schwarzemona All rights reserved.
import { useLocation } from "react-router-dom";
import { ROUTES } from "../util/navigation";
import ConfigPage from "./config";
import Chat from "./gui";

/**
 * Chat ⇔ Config の両ページを常にマウントしたまま、CSS visibility で切り替える。
 * 遷移時にマウント/アンマウントが発生しないため、即座に表示が切り替わる。
 */
export default function ChatConfigKeepAlive() {
  const location = useLocation();
  const isConfig = location.pathname === ROUTES.CONFIG;

  return (
    <div className="flex min-h-0 flex-col overflow-hidden">
      <div
        className={`flex min-h-0 flex-1 flex-col ${isConfig ? "hidden" : ""}`}
      >
        <Chat />
      </div>
      <div
        className={`min-h-0 flex-1 overflow-hidden ${isConfig ? "" : "hidden"}`}
      >
        <ConfigPage />
      </div>
    </div>
  );
}
