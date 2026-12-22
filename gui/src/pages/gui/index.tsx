// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { History } from "../../components/History";
import { PanelSide, usePanelResize } from "../../hooks/usePanelResize";
import { Chat } from "./Chat";
import {
  clampSidebarWidth,
  setHistorySidebarWidth,
  useHistorySidebarState,
} from "./historySidebar";

export default function GUI() {
  const { isOpen, width } = useHistorySidebarState();
  const { dragWidth, startResize } = usePanelResize({
    side: PanelSide.Left,
    width,
    clamp: clampSidebarWidth,
    commit: setHistorySidebarWidth,
  });

  // flex-1: 会話が短いときもチャット欄全体がビューポート高さを埋め、
  // 入力欄が常に画面下部に固定される（コンテンツは Chat 側で下寄せ）
  // w-full: 右側の設定パネル分の幅を差し引いた領域を埋める
  return (
    <div className="flex min-h-0 w-full flex-1 flex-row overflow-x-hidden">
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
