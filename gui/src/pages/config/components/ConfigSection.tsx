// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type React from "react";

interface ConfigSectionProps {
  title?: string;
  children: React.ReactNode;
  className?: string;
}

// ConfigSection for internal section organization within pages
// Not used as page wrapper - that's handled by ConfigPageLayout
export function ConfigSection({
  title,
  children,
  className = "",
}: ConfigSectionProps) {
  return (
    <div className={className}>
      {title !== undefined && title !== "" && (
        <h3 className="mb-4 font-semibold">{title}</h3>
      )}
      {children}
    </div>
  );
}
