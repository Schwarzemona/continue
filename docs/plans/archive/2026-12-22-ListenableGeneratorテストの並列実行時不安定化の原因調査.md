---
name: ListenableGeneratorテストの並列実行時不安定化の原因調査
copyright: © 2026 Schwarzemona All rights reserved.
---

# ListenableGeneratorテストの並列実行時不安定化の原因調査

## テーマの目的

`npx vitest run autocomplete/generation/ListenableGenerator.vitest.ts` が並列実行時に失敗することがある原因を特定する。

## テーマのコンテキスト

- 対象: `core/autocomplete/generation/ListenableGenerator.vitest.ts` と `ListenableGenerator.ts`
- `core/vitest.config.ts` は `fileParallelism: false` だが、`--fileParallelism` 指定時や複数 vitest プロセス同時実行時に失敗が報告されていた
- フォークによる `ListenableGenerator.ts` の変更は型・lint 修正のみで、挙動変更はない（`git diff fce7a5d78..HEAD` で確認）

## テーマの作業計画

1. テストと実装コードの読解
2. 単発実行を反復して失敗の再現と失敗メッセージの取得
3. タイマー実測プローブ（`.continue/tmp/timing-probe.mjs`）でアイドル／負荷下の時刻を計測
4. Vitest のファイル並列実行で失敗率の比較
5. 原因の特定と報告

## テーマでの問題

失敗は `should allow listeners to receive values` で発生。

```
AssertionError: expected "vi.fn()" to be called with arguments: [ 3 ]
Received: 1st call [1], 2nd call [2] / Number of calls: 2
```

listener が `3` と `null` を受け取る前に、テスト内の 50ms 待ちが終了していた。

## 問題に対し試行したこと

- 単発実行 20 回 → 2 回失敗（約 10%）
- 失敗出力の保存（`.continue/tmp/lg-fail.txt`）
- `timing-probe.mjs` による時刻計測
  - アイドル 10 回: 0 失敗。`push1@16ms → push2@32ms → push3@48ms`、`ASSERT@64ms`
  - vitest 8 プロセス並列下 15 回: 1 失敗。`push1@24.9ms → push2@40.8ms`、`ASSERT@56.8ms` で `received=[1,2]`（実際の失敗と同一 signature）
- `npx vitest run --fileParallelism <7ファイル>` 8 回 → 2 回失敗（約 25%）

### 実施した修正（方針 1: 決定的な同期へ置き換え）

`ListenableGenerator.vitest.ts` の壁時計待ちを決定的な同期へ置き換えた。

- ヘルパー `waitForProduced(lg, count)` — listener 経由で「値が実際に生成された」ことを検知して解決
- ヘルパー `listenUntilEnd(lg)` — 記録用 listener を登録し、終了信号 `null` の受信で解決
- `should allow listeners to receive values`: `setTimeout(15)` での遅延購読 → `await waitForProduced(lg, 1)`、`setTimeout(50)` 待ち → `await waitForEnd`
- `should buffer values ...`: 同様に `waitForProduced(lg, 1)` と `Promise.all([waitForInitialEnd, waitForNewEnd])` へ置換
- `should notify listeners when the generator ends`: `setTimeout(10)` 待ち → `await waitForEnd`
- `should handle cancellation` / `tee()` / `onError` テストは元々壁時計待ちがなく、無変更
- 各テストに `expect(onError).not.toHaveBeenCalled()` を追加

### 修正後の検証

| 条件                                                  | 失敗率              |
| :---------------------------------------------------- | :------------------ |
| 単発 15 回                                            | 0/15                |
| `--fileParallelism` 7 ファイル 10 回                  | 0/10                |
| vitest 8 プロセス同時実行下 10 回                     | 0/10                |
| `npx vitest run autocomplete/generation`              | 19 passed           |
| `npm run tsc:check`（core）                           | exit 0              |
| eslint 対象ファイル / prettier --check                | exit 0              |
| `npm run fork:notice:precommit` → `fork:notice:check` | markers offenders=0 |

## このテーマで分かった情報

1. **テストが壁時計依存**: 生成完了を待つ合図がなく、固定の `setTimeout` 待ち（yield 10ms / subscribe 15ms / 最終待ち 50ms）で断定言している。
2. **Windows のタイマー分解能が約 15.6ms**: `setTimeout(10)` は実際には約 16ms で発火し、3 つの yield が直列チェーンで累積して生成完了が約 48ms。最終待ちは約 50〜64ms 発火で、余裕はわずか約 2〜16ms。
3. **遅延の累積非対称性**: 生成側は 3 個の逐次タイマーでジッターが 3 倍累積する一方、アサーションは t=0 で予約された単一タイマー。競合時は生成側が遅れてアサーションに追い越される。
4. **並列実行は CPU／イベントループ競合を起こす**: vitest の worker 起動・変換・他テストがループを占有し、タイマー発火が遅延して失敗率上昇（約 10% → 約 25%）。
5. 実装 `ListenableGenerator` 側のロジック（`listen()` のバッファ再生、`_start()` の同期通知）は整合しており、 listener が取りこぼす経路はない。失敗は生成がまだ `3` を生成していないことによる。

## このテーマで新しく決めたこと

- 原因は実装の競合ではなく、テストの固定待機設計と OS タイマー分解能＋並列負荷の組み合わせである。
- 修正は壁時計待ちを決定的な同期（listener 経由の生成完了／値生成の待機）へ置き換える方式とした。
- テスト内の完了待機は「固定 `setTimeout`」ではなく「対象が実際に完了した合図」で行う方針を採る。
- `describe` ブロックの使用はこのファイルでは既存慣習（core の 175 テスト中 129 が describe 型）を踏襲し、構造変更は行わない。
