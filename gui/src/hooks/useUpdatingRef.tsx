// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { useEffect, useRef } from "react";

function useUpdatingRef<T>(value: T, deps: unknown[] = []) {
  const ref = useRef(value);

  useEffect(() => {
    ref.current = value;
    // deps は useUpdatingRef の API として呼び出し側から受ける配列であり、静的検証は不可能
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [value, ...deps]);

  return ref;
}

export default useUpdatingRef;
