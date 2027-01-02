---
name: ESLintのPromise警告はvoid前置と同期ラップで解消する
copyright: © 2026 Schwarzemona All rights reserved.
---

# ESLint の Promise 警告は void 前置と同期ラップで解消する

## 事実

- `@typescript-eslint/no-floating-promises` にはデフォルトの自動修正機能がなく、`--fix` では 1 件も解消できない（2026-12-03 実測、core/gui/vscode 合計 141 件中 0 件）。
- 検出と解消のパターン:
  - **floating Promise**: 文頭に `void` 演算子を付ける（例: `void navigate("/")`, `void dispatch(thunk(...))`, `void this.prefetchQueue.process(...)`）。await 化して実行順序を変えないようにする。
  - **`no-misused-promises`** (void 戻り値を期待するコールバック枠に async 関数を渡す場合): 同期アロー関数から `void` 呼び出しでラップする: `(e: unknown) => { void this.onError(e); }`。`this` が必要な場合はクロージャ経由で渡す（`this.onError.bind(アロー関数)` は this の束縛先が壊れるため**禁止**）。
  - **`async` なのに body に await が無いコールバック** (例: `DebugAdapterTracker.onDidSendMessage`): `async` を削除するだけで misused と floating の複数を同時に解消できる。
  - **`new Promise(async (resolve) => {...})`**: executor 自体が misused となる。executor を同期化し、本体を `void (async () => {...})()` に移す。
  - **`arr.forEach(async ...)`**: misused となる。`for (const x of arr)` ループへ書き換える（外側の `.then(async ...)` は floating ではない）。
- **`no-negated-condition` の検出条件** (プローブ実測): **else 付き if と三項演算子のみ**が対象。`if (!a) {}` 単体や `if (!a && b) {}` は検出されない。解消は本文をスワップすることで挙動を変えずに対応できる。
- ESLint 9 では compact formatter が廃止された。集計は `-f json` を用いて node で `filePath/message.ruleId/line/column` を抽出するのが確実である。
- extensions/vscode では `eslint .` が core 由来の型追跡により OOM するため、`eslint src` に限定して実行する（past 既定）。
- IDE の Problems に表示される「宣言されたが読み取られない」は TS の `noUnusedLocals` 由来のヒントであり、本リポジトリの tsc 設定では無効である。lint 修正とは無関係なため放置してよい。

## 手順・パターン

1. `npx eslint <対象> -f json > report.json` を実行し、node で ruleId 別の集計と行番号一覧を作成する。
2. 警告箇所を `Get-Content` の範囲出力（または `grep_file`）で確定させ、`void` 前置またはラップを `multi_edit` で適用する。
3. 検証は `npx eslint` (0 件確認) + `npm run tsc:check` + 各パッケージのテストで行う。PowerShell の `run_terminal_command` は毎回新規シェルを起動するため、`cd` は絶対パスで指定する。

関連: ADR 033、ナレッジ `2026-11-29-編集直後はリンターの保存遅延でディスクが旧内容.md`
