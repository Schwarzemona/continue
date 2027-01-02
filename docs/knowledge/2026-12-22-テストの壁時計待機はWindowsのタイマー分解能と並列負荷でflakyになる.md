---
name: テストの壁時計待機はWindowsのタイマー分解能と並列負荷でflakyになる
copyright: © 2026 Schwarzemona All rights reserved.
---

# テストの壁時計待機はWindowsのタイマー分解能と並列負荷でflakyになる

## 事実

- Windows の `setTimeout` 分解能は約 15.6ms で、`setTimeout(10)` は実測で約 16ms 後に発火する。10ms 刻みのテスト設計は実際には 16ms 刻みになる。
- async generator が `await setTimeout` を逐次に重ねる場合、遅延は各段で累積する。3 段なら `16 → 32 → 48ms` となり、1 段の待機（`t=0` で予約した単一タイマー）より遅延が約 3 倍大きく膨らむ。
- 生成側の遅延累積とアサーション側の単一待機は非対称で、競合時は生成側だけが追い越される。「値がまだ生成されていないのにアサーションが走る」という形で失敗する。
- CPU／イベントループ競合（vitest の worker 起動・transform・他テスト、複数 vitest プロセス同時実行）でタイマー発火がさらに遅れる。

## 実測値（ListenableGenerator.vitest.ts）

- 設計: `yield 10ms` × 3、`subscribe 15ms`、最終待ち `setTimeout(50)`。アイドル時の実測は `push1@16 → push2@32 → push3@48`、`ASSERT@64` で**余裕は約 2〜16ms** しかなかった。
- 失敗率: 単発約 10%（2/20）、`--fileParallelism` 7 ファイル並列で約 25%（2/8）。
- 失敗 signature は `expected toHaveBeenCalledWith(3)` / `received=[1, 2]`。3 と `null` が生成される前に待機が終了していた。
- 8 プロセス並列負荷下の計測で `push1@24.9 → push2@40.8`、`ASSERT@56.8` で `received=[1,2]` を取得し、実際の失敗と同一であることを確認した。

## 診断方法

- 待機と生成のどちらが遅れているかは、テスト本体では見えない。`.continue/tmp/timing-probe.mjs` のように、生成側・購読側・アサーション側の各発火時刻を `performance.now()` で出力する最小プローブを別に走らせると確定できる。
- 失敗率の比較は同一条件で 10〜15 回反復し、アイドル時と並列・負荷時で比較する。1 回の成功/失敗では判断できない。

## 対処

- 完了待機は「対象が実際に完了した合図」で行う。`ListenableGenerator` のように公開 API で購読できる場合は、`listen()` 経由で「値が生成された」事件と終了信号 `null` を待ってからアサーションする。
- `ListenableGenerator.listen()` は購読時点で `_buffer` を再生し、`_start()` の `finally` で全 listener に `null` を送る。そのため購読タイミングが多少前後しても、決定的な待機だけで全値と終了を確実に検証できる。
- `ListenableGenerator` の `listen()` と `_start()` の同期通知には取りこぼしの経路は無く、この種の失敗は実装競合ではなくテスト設計側に起因する。

## 留意点

- `ListenableGenerator.tee()` の `finally` 内にある `this._listeners.delete(resolve!)` はコメントアウトされている。tee の消費者が途中で break すると resolve listener が `_listeners` に残留する（上流由来の弱点で、今回の flaky とは無関係）。
