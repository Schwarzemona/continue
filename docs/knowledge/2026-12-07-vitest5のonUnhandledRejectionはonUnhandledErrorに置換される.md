# vitest 5 の onUnhandledRejection は onUnhandledError に置換される（TS6/TS7 移行準備）

2026-12-07 時点、gui の TypeScript 6.0.3 + vitest 5.1.1 実測。

## 事実

- `gui/tsconfig.json` の `"ignoreDeprecations": "6.0"` は残骸であり、gui の tsconfig には TS 6.0 で非推奨扱いのオプションが存在しない。削除しても `npm run tsc:check` のエラーはゼロ（削除前後で exit 0 を比較確認）。リポジトリ全体で `ignoreDeprecations` を持つのは gui のみ。
- vitest 5 ではテスト設定の `onUnhandledRejection` が廃止され、`onUnhandledError` に置換された。無効なキーは無視されるため実行時影響はないが、型エラー（TS2769）として残る。
- `onUnhandledError` のシグネチャは `(error: (TestError | Error) & { type: string }) => boolean | void`。コールバックが `false` を返すと `errorsSet` に追加されず抑制される（`State.catchError` の `if (!this.onUnhandledError || this.onUnhandledError(error) !== false) this.errorsSet.add(error)` で確認）。旧 `onUnhandledRejection` と同じ「false で抑制」意味論。

## 検証の勘所

- `tsc -p ./ --noEmit` は project references（`tsconfig.node.json`）をチェックしない。`vite.config.ts` の型エラーは通常の流れでは表面化せず、`tsc -p ./tsconfig.node.json --noEmit`（または `tsc -b`）で初めて見える。
- `tsconfig.node.json` は composite のため、`tsc -p` 実行時に `tsconfig.node.tsbuildinfo` が生成される。これは gitignore されていない生成物であり、削除不要なら片付けること。
- composite + --noEmit の増分チェックは古い tsbuildinfo を参照することがあり、編集直後に実行すると**編集前のソース行を表示する**ことがある。矛盾したら tsbuildinfo を削除して再実行する。

## 適用パターン

```typescript gui/vite.config.ts
    onUnhandledError(err) {
      // Suppress ProseMirror DOM errors in test environment
      if (
        err.message?.includes("getClientRects") ||
        err.message?.includes("prosemirror")
      ) {
        return false;
      }
      return true;
    },
```
