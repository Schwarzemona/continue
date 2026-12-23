// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type React from "react";
import type { PlacesType } from "react-tooltip";
import { HeaderButton } from "..";
import { ToolTip } from "./Tooltip";

interface HeaderButtonWithToolTipProps {
  text: string | undefined;
  onClick?: (e: React.MouseEvent) => void;
  children: React.ReactNode;
  disabled?: boolean;
  inverted?: boolean;
  active?: boolean;
  className?: string;
  onKeyDown?: (e: React.KeyboardEvent) => void;
  tabIndex?: number;
  style?: React.CSSProperties;
  backgroundColor?: string;
  hoverBackgroundColor?: string;
  tooltipPlacement?: PlacesType;
  testId?: string;
  ref?: React.Ref<HTMLButtonElement>;
}

const HeaderButtonWithToolTip = (props: HeaderButtonWithToolTipProps) => {
  return (
    <ToolTip
      place={props.tooltipPlacement ?? "bottom"}
      content={<span className="">{props.text}</span>}
    >
      <HeaderButton
        hoverBackgroundColor={props.hoverBackgroundColor}
        backgroundColor={props.backgroundColor}
        data-testid={props.testId}
        inverted={props.inverted}
        disabled={props.disabled}
        onClick={props.onClick}
        onKeyDown={props.onKeyDown}
        className={props.className}
        style={props.style}
        ref={props.ref}
        tabIndex={props.tabIndex}
      >
        {props.children}
      </HeaderButton>
    </ToolTip>
  );
};

export default HeaderButtonWithToolTip;
