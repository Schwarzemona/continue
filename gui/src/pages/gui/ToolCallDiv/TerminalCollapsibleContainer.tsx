// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { useState } from "react";
import { IndicatorBar } from "./IndicatorBar";

interface TerminalCollapsibleContainerProps {
  collapsedContent: React.ReactNode;
  expandedContent: React.ReactNode;
  className?: string;
  collapsible?: boolean;
  hiddenLinesCount?: number;
}

export function TerminalCollapsibleContainer({
  collapsedContent,
  expandedContent,
  className = "",
  collapsible = false,
  hiddenLinesCount = 0,
}: TerminalCollapsibleContainerProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!collapsible) {
    return <div className={className}>{collapsedContent}</div>;
  }

  return (
    <div className={`relative ${className}`}>
      {/* Indicator bar - shows for both collapsed and expanded states */}
      {((!isExpanded && hiddenLinesCount > 0) || isExpanded) && (
        <IndicatorBar
          text={isExpanded ? "格納" : `+${hiddenLinesCount}行表示`}
          isExpanded={isExpanded}
        />
      )}

      {/* Clickable overlay covering the entire content area */}
      {
        <div
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsExpanded(!isExpanded);
          }}
          className="absolute inset-0 z-20 cursor-pointer"
        />
      }

      {/* Content container with proper constraint for gradient */}
      <div className="relative cursor-pointer overflow-hidden rounded-lg">
        {/* Gradient overlay on top of content - only when collapsed */}
        {!isExpanded && hiddenLinesCount > 0 && (
          <div className="from-editor pointer-events-none absolute top-4 right-[9px] left-[9px] z-5 h-[100px] rounded-t-md bg-linear-to-b to-transparent" />
        )}

        {isExpanded ? expandedContent : collapsedContent}
      </div>
    </div>
  );
}
