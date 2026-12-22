// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import type { ComponentType } from "react";
import { useState } from "react";
import { vscBackground } from ".";

interface ToggleProps {
  children: React.ReactNode;
  title: React.ReactNode;
  icon?: ComponentType<React.SVGProps<SVGSVGElement>>;
  testId?: string;
  defaultOpen?: boolean;
}

function ToggleDiv({
  children,
  title,
  icon: Icon,
  testId = "context-items-peek",
  defaultOpen = false,
}: ToggleProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div
      className={`pl-2`}
      style={{
        backgroundColor: vscBackground,
      }}
    >
      {/* ヘッダーは本文テキスト＋開閉アイコン分の幅に収める（クリック領域も同じ） */}
      <div
        className="text-description inline-flex w-fit cursor-pointer items-center gap-1 hover:brightness-125"
        onClick={() => {
          setOpen((prev) => !prev);
        }}
        data-testid={testId}
      >
        {Icon && <Icon className="h-4 w-4 shrink-0" />}
        <span className="transition-colors duration-200">{title}</span>
        <ChevronRightIcon
          className={`h-4 w-4 shrink-0 transition-transform duration-200 ease-in-out ${
            open ? "rotate-90" : "rotate-0"
          }`}
        />
      </div>

      <div
        className={`overflow-y-auto transition-all duration-300 ease-in-out ${
          open ? "max-h-[50vh] opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        {children}
      </div>
    </div>
  );
}

export default ToggleDiv;
