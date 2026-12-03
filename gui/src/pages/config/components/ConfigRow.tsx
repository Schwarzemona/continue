// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import React from "react";
import { Button } from "../../../components/ui/Button";
import { cn } from "../../../util/cn";
import { fontSize } from "../../../util";

export interface ConfigRowProps {
  title: string;
  description: string;
  icon?: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  onClick?: () => void;
  disabled?: boolean;
  children?: React.ReactNode;
  className?: string;
}

export function ConfigRow({
  title,
  description,
  icon: Icon,
  onClick,
  disabled = false,
  children,
  className = "",
}: ConfigRowProps) {
  const baseClasses =
    "flex items-start justify-between rounded-md transition-colors px-4 py-3";
  const interactiveClasses = onClick
    ? "hover:bg-list-hover cursor-pointer"
    : "";
  const disabledClasses = disabled ? "opacity-50 cursor-not-allowed" : "";

  const handleClick = (event: React.MouseEvent) => {
    if (!disabled && onClick) {
      const target = event.target as HTMLElement;
      const isInteractiveChild = target.closest(
        'button, input, textarea, select, [role="button"], [role="switch"]',
      );

      if (
        !isInteractiveChild ||
        target.closest("[data-config-row]") === event.currentTarget
      ) {
        onClick();
      }
    }
  };

  if (onClick) {
    return (
      <Button
        variant="ghost"
        className={cn(
          baseClasses,
          interactiveClasses,
          disabledClasses,
          "!my-0 text-left",
          className,
        )}
        onClick={handleClick}
        disabled={disabled}
        data-config-row
      >
        <div className="flex flex-col">
          <span className="font-medium" style={{ fontSize: fontSize(0) }}>
            {title}
          </span>
          <p
            className="mt-0.5 text-gray-500"
            style={{ fontSize: fontSize(-1) }}
          >
            {description}
          </p>
        </div>
        <div className="flex items-center gap-4">
          {children}
          {Icon && <Icon className="h-5 w-5 flex-shrink-0 text-gray-400" />}
        </div>
      </Button>
    );
  }

  return (
    <div
      className={cn(baseClasses, disabledClasses, className)}
      data-config-row
    >
      <div className="flex flex-col">
        <span className="font-medium" style={{ fontSize: fontSize(0) }}>
          {title}
        </span>
        <p className="mt-0.5 text-gray-500" style={{ fontSize: fontSize(-1) }}>
          {description}
        </p>
      </div>
      <div className="flex items-center gap-4">
        {children}
        {Icon && <Icon className="h-5 w-5 flex-shrink-0 text-gray-400" />}
      </div>
    </div>
  );
}
