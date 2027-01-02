// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import {
  ListboxButton as HLButton,
  Listbox as HLListbox,
  ListboxOption as HLOption,
  ListboxOptions as HLOptions,
} from "@headlessui/react";
import type * as React from "react";
import { defaultBorderRadius, vscCommandCenterInactiveBorder } from "..";
import { cn } from "../../util/cn";
import type { FontSizeModifier } from "./font";
import { useFontSize } from "./font";

// HeadlessUI の className / style は any 寄りの型のため、
// このラッパーでは文字列 / 関数形式 / CSSProperties を受ける形に絞る。
// 関数形式は cn にそのまま渡すと落ちてしまうため、合成してから渡す。
type ClassNameProp<Bag> = string | ((bag: Bag) => string);

function mergeClassName<Bag>(
  base: string,
  className: ClassNameProp<Bag> | undefined,
): string | ((bag: Bag) => string) {
  return typeof className === "function"
    ? (bag) => cn(base, className(bag))
    : cn(base, className);
}

interface ListboxButtonBag {
  disabled: boolean;
  invalid: boolean;
  hover: boolean;
  focus: boolean;
  autofocus: boolean;
  open: boolean;
  active: boolean;
  value: unknown;
}

type ListboxButtonProps = Omit<
  React.ComponentProps<typeof HLButton>,
  "className" | "style"
> & {
  className?: ClassNameProp<ListboxButtonBag>;
  style?: React.CSSProperties;
  fontSizeModifier?: FontSizeModifier;
};

const ListboxButton = ({
  fontSizeModifier = -3,
  ref,
  className,
  ...props
}: ListboxButtonProps) => {
  const fontSize = useFontSize(fontSizeModifier);
  return (
    <HLButton
      ref={ref}
      {...props}
      className={mergeClassName(
        "border-border bg-vsc-input-background text-vsc-foreground m-0 flex flex-1 cursor-pointer flex-row items-center gap-1 border border-solid px-1 py-0.5 text-left transition-colors duration-200",
        className,
      )}
      style={{
        fontSize,
        borderRadius: defaultBorderRadius,
        ...props.style,
      }}
    />
  );
};

interface ListboxOptionsBag {
  open: boolean;
}

type ListboxOptionsProps = Omit<
  React.ComponentProps<typeof HLOptions>,
  "className" | "style"
> & {
  className?: ClassNameProp<ListboxOptionsBag>;
  style?: React.CSSProperties;
  fontSizeModifier?: FontSizeModifier;
};
const ListboxOptions = ({
  fontSizeModifier = -3,
  ref,
  className,
  ...props
}: ListboxOptionsProps) => {
  const fontSize = useFontSize(fontSizeModifier);
  return (
    <HLOptions
      ref={ref}
      anchor={"bottom start"}
      {...props}
      className={mergeClassName(
        "bg-vsc-input-background flex w-max max-w-[400px] min-w-[160px] flex-col overflow-auto px-0 shadow-md",
        className,
      )}
      style={{
        border: `1px solid ${vscCommandCenterInactiveBorder}`,
        fontSize,
        borderRadius: defaultBorderRadius,
        zIndex: 200000,
        ...props.style,
      }}
    />
  );
};

interface ListboxOptionBag {
  active: boolean;
  focus: boolean;
  selected: boolean;
  disabled: boolean;
  selectedOption: boolean;
}

type ListboxOptionProps = Omit<
  React.ComponentProps<typeof HLOption>,
  "className" | "style"
> & {
  className?: ClassNameProp<ListboxOptionBag>;
  style?: React.CSSProperties;
  fontSizeModifier?: FontSizeModifier;
};
const ListboxOption = ({
  fontSizeModifier = -3,
  ref,
  className,
  ...props
}: ListboxOptionProps) => {
  const fontSize = useFontSize(fontSizeModifier);
  return (
    <HLOption
      ref={ref}
      {...props}
      className={mergeClassName(
        cn(
          "text-foreground flex flex-row items-center justify-between px-2 py-1 select-none",
          props.disabled === true
            ? "opacity-50"
            : "background-transparent hover:bg-list-active hover:text-list-active-foreground cursor-pointer opacity-100",
        ),
        className,
      )}
      style={{
        fontSize,
        ...props.style,
      }}
    />
  );
};

const Listbox = HLListbox;

export { Listbox, ListboxButton, ListboxOption, ListboxOptions };
