// File name: useThrottledValue.test.ts
// © 2026 Schwarzemona All rights reserved.
import { act, renderHook } from "@testing-library/react";
import { vi } from "vitest";
import { useThrottledValue } from "./useThrottledValue";

test("useThrottledValue: 初回値は即座に通過し、間隔内の後続値は間隔末尾で最新値が通過する", () => {
  vi.useFakeTimers();
  try {
    const { result, rerender } = renderHook(
      ({ value, enabled }) => useThrottledValue(value, enabled, 150),
      { initialProps: { value: "a", enabled: true } },
    );

    // リーディングエッジ: 初回値は即座に見える
    expect(result.current).toBe("a");

    rerender({ value: "ab", enabled: true });
    rerender({ value: "abc", enabled: true });
    // 間隔内の更新は抑止される
    expect(result.current).toBe("a");

    act(() => {
      vi.advanceTimersByTime(150);
    });
    // トレーリングエッジ: 取りこぼしなく最新値が通過
    expect(result.current).toBe("abc");
  } finally {
    vi.useRealTimers();
  }
});

test("useThrottledValue: 間隔経過後の値は即座に通過する", () => {
  vi.useFakeTimers();
  try {
    const { result, rerender } = renderHook(
      ({ value }) => useThrottledValue(value, true, 150),
      { initialProps: { value: "a" } },
    );

    act(() => {
      vi.advanceTimersByTime(200);
    });
    rerender({ value: "ab" });
    expect(result.current).toBe("ab");
  } finally {
    vi.useRealTimers();
  }
});

test("useThrottledValue: enabled=false へ切り替えると待 timers を破棄して即座に通過する(ストリーム終了の回帰テスト)", () => {
  vi.useFakeTimers();
  try {
    const { result, rerender } = renderHook(
      ({ value, enabled }) => useThrottledValue(value, enabled, 150),
      { initialProps: { value: "a", enabled: true } },
    );

    rerender({ value: "ab", enabled: true });
    expect(result.current).toBe("a"); // 保留中

    rerender({ value: "full text", enabled: false });
    expect(result.current).toBe("full text"); // 即座

    act(() => {
      vi.advanceTimersByTime(300);
    });
    // 古いトレーリングタイマーが古い値で上書きしてはならない
    expect(result.current).toBe("full text");
  } finally {
    vi.useRealTimers();
  }
});

test("useThrottledValue: intervalMs=0 は常に即座通過、同一値の再指定で状態変化は起きない", () => {
  const { result, rerender } = renderHook(
    ({ value }) => useThrottledValue(value, true, 0),
    { initialProps: { value: "a" } },
  );
  rerender({ value: "ab" });
  expect(result.current).toBe("ab");

  rerender({ value: "ab" });
  expect(result.current).toBe("ab");
});
