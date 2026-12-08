// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { getMetaKeyLabel } from "../../../../util";
import { GeneratingIndicator } from "./GeneratingIndicator";

interface StreamingToolbarProps {
  onStop: () => void;
  displayText?: string;
  /** 生成中のラベル(未指定時は "生成中") */
  indicatorText?: string;
}

export function StreamingToolbar({
  onStop,
  displayText = "生成中止",
  indicatorText,
}: StreamingToolbarProps) {
  return (
    <div className="flex w-full items-center justify-between">
      <GeneratingIndicator text={indicatorText} />
      <div
        onClick={onStop}
        className="cursor-pointer px-1.5 py-0.5 hover:brightness-125"
      >
        <span className="text-description">{displayText}</span>
        <span className="text-description-muted ml-1 opacity-75">
          {getMetaKeyLabel()} + ⌫
        </span>
      </div>
    </div>
  );
}
