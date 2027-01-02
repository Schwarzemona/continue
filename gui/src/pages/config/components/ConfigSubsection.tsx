// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type React from "react";

interface ConfigSubsectionProps {
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export function ConfigSubsection({
  title,
  children,
  className = "",
}: ConfigSubsectionProps) {
  return (
    <div className={className}>
      {title !== undefined && title !== "" && (
        <h3 className="mb-2 font-semibold">{title}</h3>
      )}
      {children}
    </div>
  );
}
