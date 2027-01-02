// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import {
  ArrowPathRoundedSquareIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
} from "@heroicons/react/24/outline";
import Panzoom from "@panzoom/panzoom";
import mermaid from "mermaid";
import { useEffect, useRef, useState } from "react";
import { useDebouncedEffect } from "../find/useDebounce";
import { ToolTip } from "../gui/Tooltip";

const MINIMUM_ZOOM_STEP = 0.05;

const MERMAID_THEME_COLORS = {
  background: "#bfbfbf",
  primaryColor: "#efefef",
  primaryTextColor: "#7f7f7f",
  primaryBorderColor: "#7f7f7f",
  secondaryColor: "#efefef",
  secondaryTextColor: "#7f7f7f",
  secondaryBorderColor: "#7f7f7f",
  tertiaryColor: "#efefef",
  tertiaryTextColor: "#7f7f7f",
  tertiaryBorderColor: "#7f7f7f",
  noteBkgColor: "#bfbfbf",
  noteTextColor: "#7f7f7f",
  noteBorderColor: "#7f7f7f",
  lineColor: "#7f7f7f",
  textColor: "#7f7f7f",
  mainBkg: "#bfbfbf",
  errorBkgColor: "#ffffff",
  errorTextColor: "#7f7f7f",
  nodeBorder: "#7f7f7f",
  clusterBkg: "#bfbfbf",
  clusterBorder: "#7f7f7f",
  defaultLinkColor: "#7f7f7f",
  titleColor: "#7f7f7f",
  edgeLabelBackground: "#bfbfbf",
  activeTaskBkgColor: "#bfbfbf",
  activeTaskBorderColor: "#7f7f7f",
  doneTaskBkgColor: "#0f0f0f",
  doneTaskBorderColor: "#7f7f7f",
  critBkgColor: "#ffffff",
  critBorderColor: "#7f7f7f",
  taskTextColor: "#7f7f7f",
  taskTextOutsideColor: "#7f7f7f",
  taskTextLightColor: "#7f7f7f",
  sectionBkgColor: "#bfbfbf",
  altSectionBkgColor: "#dfdfdf",
  sectionBkgColor2: "#bfbfbf",
  excludeBkgColor: "#3f3f3f",
  fillType0: "#264f78",
  fillType1: "#3a6db3",
  fillType2: "#59bc89",
  fillType3: "#4d8bf0",
  fillType4: "#3a6db3",
  fillType5: "#264f78",
  fillType6: "#59bc89",
  fillType7: "#4d8bf0",
};

mermaid.initialize({
  startOnLoad: false,
  securityLevel: "loose",
  theme: "base",
  themeVariables: {
    ...MERMAID_THEME_COLORS,
    fontSize: "14px",
    fontFamily: "var(--vscode-font-family)",
  },
});

export default function MermaidDiagram({ code }: { code: string }) {
  const mermaidRenderContainerRef = useRef<HTMLDivElement>(null);
  const zoomInButtonRef = useRef<SVGSVGElement>(null);
  const zoomOutButtonRef = useRef<SVGSVGElement>(null);
  const resetZoomButtonRef = useRef<SVGSVGElement>(null);

  // 描画が完了した code を保持し、現在の code との比較でローディングを派生する
  // （code 変更時に effect で setIsLoading(true) しない）
  const [renderedCode, setRenderedCode] = useState<string | null>(null);
  const isLoading = renderedCode !== code;
  const [error, setError] = useState("");

  /**
   * 描画ごとに生成した Panzoom と listener を解除する後始末。
   * 以前は再描画のたびに追加するだけで解除しておらず、listener と Panzoom が蓄積していた。
   */
  const disposeRenderRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      disposeRenderRef.current?.();
      disposeRenderRef.current = null;
    };
  }, []);

  useDebouncedEffect(
    () => {
      if (mermaidRenderContainerRef.current) {
        mermaidRenderContainerRef.current.innerHTML = "";
      }
      const diagramId = `mermaid-id-${Math.random().toString(36).substring(2)}`;
      void (async () => {
        if (!mermaidRenderContainerRef.current) return;
        try {
          await mermaid.parse(code);
          const renderedSVG = await mermaid.render(diagramId, code);
          // await 中に unmount されると ref は null に戻るため、型を広げて受ける
          const container =
            mermaidRenderContainerRef.current as HTMLDivElement | null;
          if (container === null) {
            return;
          }
          container.innerHTML = renderedSVG.svg;
          setError("");

          // 新しい Panzoom を作る前に、前回の Panzoom と listener を解除する
          disposeRenderRef.current?.();
          disposeRenderRef.current = null;

          const panzoom = Panzoom(container, {
            step: MINIMUM_ZOOM_STEP,
          });
          const listeners: {
            target: EventTarget;
            type: string;
            handler: EventListener;
          }[] = [];
          const listen = (
            target: EventTarget | null | undefined,
            type: string,
            handler: EventListener,
          ) => {
            if (!target) {
              return;
            }
            // removeEventListener は disposeRenderRef に集約し、再描画前と
            // unmount の useEffect cleanup で一括実行する（ルールは ref 経由の
            // 解除を追跡できない）。
            // eslint-disable-next-line @eslint-react/web-api-no-leaked-event-listener -- cleanup via disposeRenderRef
            target.addEventListener(type, handler);
            listeners.push({ target, type, handler });
          };

          listen(zoomInButtonRef.current, "click", () =>
            panzoom.zoomIn({ step: MINIMUM_ZOOM_STEP * 4 }),
          );
          listen(zoomOutButtonRef.current, "click", () =>
            panzoom.zoomOut({ step: MINIMUM_ZOOM_STEP * 4 }),
          );
          listen(resetZoomButtonRef.current, "click", () => panzoom.reset());
          listen(container.parentElement, "wheel", (event) => {
            if (!(event instanceof WheelEvent) || !event.shiftKey) {
              return;
            }
            panzoom.zoomWithWheel(event);
          });

          disposeRenderRef.current = () => {
            listeners.forEach(({ target, type, handler }) => {
              target.removeEventListener(type, handler);
            });
            listeners.length = 0;
            panzoom.destroy();
          };
        } catch (err) {
          if (err instanceof Error && err.message) {
            setError(err.message);
          } else {
            setError(
              "Mermaid図の解析または描画中に、不明なエラーが発生しました。",
            );
          }
        }
        setRenderedCode(code);
      })();
    },
    500,
    [code],
  );

  return (
    <>
      {isLoading && <div className="text-vsc-foreground">図を作成中……</div>}
      {error ? (
        <div className="text-error whitespace-pre">{error}</div>
      ) : (
        <div className="mermaid relative">
          <div className="absolute right-0 z-10 m-2 flex items-center gap-x-1">
            <ToolTip content={"Zoom In"}>
              <MagnifyingGlassPlusIcon
                ref={zoomInButtonRef}
                className="h-4 w-4 cursor-pointer"
              />
            </ToolTip>
            <ToolTip content={"Zoom Out"}>
              <MagnifyingGlassMinusIcon
                ref={zoomOutButtonRef}
                className="h-4 w-4 cursor-pointer"
              />
            </ToolTip>

            <ToolTip content="Reset Zoom">
              <ArrowPathRoundedSquareIcon
                ref={resetZoomButtonRef}
                className="h-4 w-4 cursor-pointer"
              />
            </ToolTip>
          </div>
          <div
            className="flex min-h-5 justify-center"
            ref={mermaidRenderContainerRef}
          />
        </div>
      )}
    </>
  );
}
