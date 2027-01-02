// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { ChevronRightIcon } from "@heroicons/react/24/outline";

interface ToggleProps {
  isOpen: boolean;
  onToggle: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export function Toggle({
  isOpen,
  onToggle,
  title,
  subtitle,
  children,
}: ToggleProps) {
  return (
    <div>
      <div
        className="flex cursor-pointer items-start gap-2 text-left font-semibold"
        onClick={onToggle}
      >
        <ChevronRightIcon
          className={`mt-0.5 h-4 w-4 transition-transform ${
            isOpen ? "rotate-90" : ""
          }`}
        />
        <div>
          <span>{title}</span>
          {subtitle !== undefined && subtitle !== "" && (
            <p className="text-description my-1 font-normal">{subtitle}</p>
          )}
        </div>
      </div>
      <div
        className={`overflow-hidden transition-all duration-400 ease-in-out ${
          isOpen ? "mt-4 max-h-screen" : "max-h-0"
        }`}
      >
        <div className="pl-6">{children}</div>
      </div>
    </div>
  );
}
