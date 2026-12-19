// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { ChevronDownIcon, ChevronRightIcon } from "@heroicons/react/24/outline";
import type { ReactNode } from "react";
import { useState } from "react";

export interface ExpanderProps {
  label: string;
  children: ReactNode;
}

export default function Expander({ label, children }: ExpanderProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div>
      <div
        className=""
        onClick={() => {
          setExpanded(!expanded);
        }}
      >
        {expanded ? (
          <ChevronDownIcon className="h-[16px] w-[16px]" />
        ) : (
          <ChevronRightIcon className="h-[16px] w-[16px]" />
        )}{" "}
        <span className="align-top font-bold">{label}</span>
      </div>
      {expanded && <div>{children}</div>}
    </div>
  );
}
