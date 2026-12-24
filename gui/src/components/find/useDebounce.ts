// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { useEffect, useRef, useState } from "react";

export function useDebounceValue<T>(value: T, delay = 500): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]);

  return debouncedValue;
}

export function useDebouncedEffect(
  effect: () => void,
  delay: number,
  deps: unknown[],
) {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const callBackRef = useRef(() => {
    // no-op: 初期値。下記の useEffect で effect へ差し替わる
  });

  useEffect(() => {
    // do not want the timeout to reset on effect dep change
    callBackRef.current = effect;
  }, [effect]);

  useEffect(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = setTimeout(() => {
      callBackRef.current();
    }, delay);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
    // deps は useDebouncedEffect の API として呼び出し側から受ける配列であり、静的検証は不可能
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [delay, ...deps]);
}
