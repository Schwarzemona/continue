// File name: ChatConfigKeepAlive.tsx
// © 2026 Schwarzemona All rights reserved.
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { PanelSide, usePanelResize } from "../hooks/usePanelResize";
import { ROUTES } from "../util/navigation";
import ConfigPage from "./config";
import {
  fitConfigPanelWidth,
  getConfigPanelWidth,
  saveConfigPanelOpenState,
  setConfigPanelWidth,
} from "./config/configPanelState";
import Chat from "./gui";

/**
 * Chat ⇔ Config を常にマウントしたまま、設定のみ CSS で表示切替する。
 * 遷移時にマウント/アンマウントが発生しないため、即座に表示が切り替わる。
 * 設定は履歴サイドバーと同じく、会話欄の右側に枠(パネル)として表示する。
 */
export default function ChatConfigKeepAlive() {
  const location = useLocation();
  const isConfig = location.pathname === ROUTES.CONFIG;

  // 開閉状態を webview の一時キャッシュに反映し、reload 後も同じ状態に復元する。
  // このコンポーネントは / と /config でのみマウントされるため、
  // 履歴・統計などの全画面ページへ開いたまま遷移しても状態は上書きされない。
  useEffect(() => {
    saveConfigPanelOpenState(location.pathname, location.search);
  }, [location.pathname, location.search]);

  // パネル幅は行コンテナの実幅から逆算する(右端がウィンドウ端に一致するように)
  const rowRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  useEffect(() => {
    const el = rowRef.current;
    if (!el) {
      return;
    }
    const observer = new ResizeObserver(() => {
      setContainerWidth(el.clientWidth);
    });
    observer.observe(el);
    setContainerWidth(el.clientWidth);
    return () => {
      observer.disconnect();
    };
  }, []);

  const [panelWidth, setPanelWidth] = useState(getConfigPanelWidth);
  const clampToContainer = useCallback(
    (width: number) => fitConfigPanelWidth(width, containerWidth),
    [containerWidth],
  );
  const commitPanelWidth = useCallback((width: number) => {
    setPanelWidth(width);
    setConfigPanelWidth(width);
  }, []);
  const { dragWidth, startResize } = usePanelResize({
    side: PanelSide.Right,
    width: panelWidth,
    clamp: clampToContainer,
    commit: commitPanelWidth,
  });

  const usedPanelWidth = clampToContainer(dragWidth ?? panelWidth);

  return (
    <div
      ref={rowRef}
      className="flex min-h-0 w-full flex-1 flex-row overflow-hidden"
    >
      {/* 会話欄: 設定パネルの開閉でも再マウントしない */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <Chat />
      </div>

      {/* 設定パネル: /config のときのみ表示（display:noneでもmountは維持される）。
          shrink-0 で縮ませず、幅は上の逆算済み値のみを使う */}
      <div
        className={`min-h-0 shrink-0 flex-row ${isConfig ? "flex" : "hidden"}`}
      >
        <div
          onMouseDown={startResize}
          title="ドラッグでパネルの幅を変更"
          className="hover:bg-border w-1 shrink-0 cursor-col-resize"
        />
        <aside
          style={{ width: usedPanelWidth }}
          className="border-vsc-input-border flex min-h-0 shrink-0 flex-col overflow-hidden border-0 border-l border-solid"
        >
          <ConfigPage />
        </aside>
      </div>
    </div>
  );
}
