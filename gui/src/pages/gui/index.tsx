// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { useState } from "react";
import { History } from "../../components/History";
import { Chat } from "./Chat";
import {
  clampSidebarWidth,
  setHistorySidebarWidth,
  useHistorySidebarState,
} from "./historySidebar";

export default function GUI() {
  const { isOpen, width } = useHistorySidebarState();
  const [dragWidth, setDragWidth] = useState<number | null>(null);

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = width;
    let currentWidth = startWidth;

    const onMouseMove = (moveEvent: MouseEvent) => {
      currentWidth = clampSidebarWidth(startWidth + moveEvent.clientX - startX);
      setDragWidth(currentWidth);
    };
    const onMouseUp = () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      document.body.style.cursor = "";
      setDragWidth(null);
      setHistorySidebarWidth(currentWidth);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    document.body.style.cursor = "col-resize";
  };

  // flex-1: 会話が短いときもチャット欄全体がビューポート高さを埋め、
  // 入力欄が常に画面下部に固定される（コンテンツは Chat 側で下寄せ）
  return (
    <div className="flex min-h-0 w-screen flex-1 flex-row overflow-x-hidden">
      {isOpen && (
        <>
          <aside
            style={{ width: dragWidth ?? width }}
            className="no-scrollbar border-vsc-input-border min-h-0 shrink-0 overflow-y-auto border-0 border-r border-solid"
          >
            <History />
          </aside>
          <div
            onMouseDown={startResize}
            title="ドラッグでサイドバーの幅を変更"
            className="hover:bg-border w-1 shrink-0 cursor-col-resize"
          />
        </>
      )}
      <main className="no-scrollbar flex min-h-0 min-w-0 flex-1 flex-col">
        <Chat />
      </main>
    </div>
  );
}
