// File name: useThrottledValue.ts
// © 2026 Schwarzemona All rights reserved.
import { useEffect, useRef, useState } from "react";

/**
 * 高頻度で変化する値(ストリーミング中のコンテンツ等)を、
 * intervalMs に最大1回までしか変化させないよう間引く。
 *
 * - リーディングエッジ: 前回通過から intervalMs 以上経過していれば即座に通過
 * - トレーリングエッジ: 間隔内に溜まった最新値は、間隔末尾で必ず通過(取りこぼしなし)
 * - enabled=false(ストリーム終了後等)の場合は値をそのまま通過させる
 *
 * Markdown の再パースのような「値1回あたりに O(n) のコストがかかる購読」を
 * ストリーミング中に毎トークンではなく数Hzへ抑えるために使う。
 */
export function useThrottledValue<T>(
  value: T,
  enabled: boolean,
  intervalMs: number,
): T {
  const [throttled, setThrottled] = useState<T>(value);
  const lastPassAtRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (timerRef.current !== undefined) {
      clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }

    if (!enabled) {
      // enabled=false の間は返り値を value から直接派生するため setState 不要
      return;
    }

    const now = Date.now();
    const elapsed = now - lastPassAtRef.current;
    if (elapsed >= intervalMs) {
      lastPassAtRef.current = now;
      setThrottled(value);
      return;
    }

    timerRef.current = setTimeout(() => {
      timerRef.current = undefined;
      lastPassAtRef.current = Date.now();
      setThrottled(value);
    }, intervalMs - elapsed);
  }, [value, enabled, intervalMs]);

  // アンマウント時に未消化のトレーリングタイマーを破棄する
  useEffect(
    () => () => {
      if (timerRef.current !== undefined) {
        clearTimeout(timerRef.current);
        timerRef.current = undefined;
      }
    },
    [],
  );

  // enabled=false(ストリーム終了後等)はスロットリング不要、value をそのまま通過させる
  return enabled ? throttled : value;
}
