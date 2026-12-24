// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { CSSProperties, ReactElement } from "react";
import { cloneElement, useId, useState } from "react";
import ReactDOM from "react-dom";
import type { ITooltip } from "react-tooltip";
import { Tooltip } from "react-tooltip";
import { vscBackground, vscForeground } from "..";
import { varWithFallback } from "../../styles/theme";
import { fontSize } from "../../util";

// Needed to override styles in react-tooltip
const TooltipStyles: CSSProperties = {
  fontSize: fontSize(-2),
  backgroundColor: vscBackground,
  outline: `0.5px solid ${varWithFallback("description")}`,
  color: vscForeground,
  padding: "4px 8px",
  zIndex: 1000,
  maxWidth: "80vw",
  textAlign: "center",
};

export function ToolTip({
  children,
  content,
  ...props
}: Omit<ITooltip, "id" | "children" | "content"> & {
  content: ITooltip["children"];
  children: ReactElement;
}) {
  const tooltipId = useId();

  const combinedStyles = {
    ...TooltipStyles,
    ...props.style,
  };

  // portal 先 div は index.html 静的要素のため、state 初期化子で 1 回読む
  // （render 中の DOM 読み取りを避ける）
  const [tooltipPortalDiv] = useState(() =>
    document.getElementById("tooltip-portal-div"),
  );

  // `data-*` attributes are not part of `ReactElement`'s default props type,
  // so the child is viewed as a generic prop record before cloning.
  // 任意の child 要素へ data-tooltip-id を付与する用途は cloneElement の正当な使用
  // （wrapper 要素では tooltip の位置指定の anchor が変わらないため代替にできない）
  // eslint-disable-next-line @eslint-react/no-clone-element
  const childrenWithTooltipId = cloneElement(
    children as ReactElement<Record<string, unknown>>,
    {
      "data-tooltip-id": tooltipId,
    },
  );

  return (
    <>
      {childrenWithTooltipId}
      {tooltipPortalDiv &&
        ReactDOM.createPortal(
          <Tooltip
            {...props}
            id={tooltipId}
            noArrow
            style={combinedStyles}
            opacity={1}
            delayShow={200}
          >
            {content}
          </Tooltip>,
          tooltipPortalDiv,
        )}
    </>
  );
}
