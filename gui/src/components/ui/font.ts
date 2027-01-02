// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { useMemo } from "react";
import { useLocalStorage } from "../../context/LocalStorage";

export type FontSizeModifier = number | ((fontSize: number) => number);

export const useFontSize = (modifier?: FontSizeModifier) => {
  const { fontSize } = useLocalStorage();
  return useMemo(() => {
    return modifier === undefined ||
      modifier === 0 ||
      (typeof modifier === "number" && Number.isNaN(modifier))
      ? fontSize
      : typeof modifier === "number"
        ? fontSize + modifier
        : modifier(fontSize);
  }, [fontSize, modifier]);
};
