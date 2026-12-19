// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { ChevronDownIcon, PlusIcon } from "@heroicons/react/24/outline";
import { ToolTip } from "./gui/Tooltip";
import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
} from "./ui/Listbox";

interface DropdownOption {
  value: string;
  label: string;
}

interface DropdownButtonProps {
  title: string;
  options: DropdownOption[];
  onOptionClick: (value: string) => void;
  addButtonTooltip?: string;
  className?: string;
  variant?: "default" | "sm";
}

export function DropdownButton({
  title,
  options,
  onOptionClick,
  addButtonTooltip,
  className = "",
  variant = "default",
}: DropdownButtonProps) {
  const isSmall = variant === "sm";
  const titleSize = isSmall ? " font-semibold" : "font-semibold";
  const marginBottom = isSmall ? "mb-2" : "mb-4";

  return (
    <div
      className={`${marginBottom} flex items-center justify-between ${className}`}
    >
      <h3 className={`my-0 ${titleSize}`}>{title}</h3>
      <Listbox
        value={null}
        onChange={() => {
          // no-op: 選択値を持たない UI のため、変更を処理しない
        }}
      >
        <div className="relative">
          <ToolTip content={addButtonTooltip}>
            <ListboxButton
              className={`focus-visible:ring-ring border-description text-description ring-offset-background hover:enabled:bg-input hover:enabled:text-foreground inline-flex h-7 items-center justify-center gap-1 rounded-md border border-solid bg-transparent px-1.5 py-1 font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50`}
              aria-label={addButtonTooltip}
            >
              <PlusIcon className="h-3 w-3" />
              <ChevronDownIcon className="h-3 w-3" />
            </ListboxButton>
          </ToolTip>
          <ListboxOptions className="max-w-36 min-w-32" anchor="bottom end">
            {options.map((option) => (
              <ListboxOption
                key={option.value}
                value={option.value}
                className={({ active }: { active: boolean }) =>
                  `relative flex cursor-default items-center gap-3 py-2 pr-4 pl-4 select-none ${
                    active
                      ? "bg-list-active text-list-active-foreground"
                      : "text-foreground"
                  }`
                }
                onClick={() => {
                  onOptionClick(option.value);
                }}
              >
                <span className="block truncate">{option.label}</span>
              </ListboxOption>
            ))}
          </ListboxOptions>
        </div>
      </Listbox>
    </div>
  );
}
