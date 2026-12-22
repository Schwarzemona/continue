// File name: usePanelResize.ts
// © 2026 Schwarzemona All rights reserved.
import {
  useCallback,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";

/** パネルが配置される側 */
export enum PanelSide {
  Left = "left",
  Right = "right",
}

interface UsePanelResizeParams {
  /**
   * パネルが配置される側。
   * 左側のパネルは右へドラッグして広げ、右側のパネルは左へドラッグして広げる。
   */
  side: PanelSide;
  /** 確定済みのパネル幅(px) */
  width: number;
  /** ドラッグ中の幅を許容範囲に収める関数 */
  clamp: (width: number) => number;
  /** ドラッグ確定時に新しい幅を確定する関数 */
  commit: (width: number) => void;
}

interface UsePanelResizeResult {
  /** ドラッグ中の幅。ドラッグしていないときは null */
  dragWidth: number | null;
  /** 境界線(mousedown)から幅変更を開始する */
  startResize: (e: ReactMouseEvent) => void;
}

/**
 * 境界線をドラッグしてサイドパネルの幅を変更するフック。
 * 履歴サイドバーと設定パネルで同じ挙動を共有する。
 */
export function usePanelResize({
  side,
  width,
  clamp,
  commit,
}: UsePanelResizeParams): UsePanelResizeResult {
  const [dragWidth, setDragWidth] = useState<number | null>(null);

  const startResize = useCallback(
    (e: ReactMouseEvent) => {
      e.preventDefault();
      const startX = e.clientX;
      const startWidth = width;
      // 左側パネルは右方向に、右側パネルは左方向に広げる
      const direction = side === PanelSide.Left ? 1 : -1;
      let currentWidth = startWidth;

      const onMouseMove = (moveEvent: MouseEvent) => {
        currentWidth = clamp(
          startWidth + direction * (moveEvent.clientX - startX),
        );
        setDragWidth(currentWidth);
      };
      const onMouseUp = () => {
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
        document.body.style.cursor = "";
        setDragWidth(null);
        commit(currentWidth);
      };

      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
      document.body.style.cursor = "col-resize";
    },
    [side, width, clamp, commit],
  );

  return { dragWidth, startResize };
}
