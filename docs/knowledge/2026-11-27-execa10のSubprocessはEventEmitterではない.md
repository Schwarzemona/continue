# execa 10 の Subprocess は EventEmitter ではない（nodeChildProcess が脱出口）

2026-11-27 時点、`extensions/cli`（execa ^10.2.1）実測。テーマアーカイブ `2026-11-27-CLIサルベージとSDK移植ビルド.md`。

## 事実

- execa v10 の `Subprocess` 型から Node の EventEmitter API（`.on(...)`）と `.killed` が削除されている（ランタイムでも EventEmitter 扱いでない）。`src/smoke-api/smoke-api-helpers.ts` の `proc.on("exit")` / `proc.killed` が TS2339 / TS2551 化。
- 型定義 `subprocess.d.ts` の `nodeChildProcess: ChildProcess` が Node 生の子プロセスへ達する公式エスケープハッチ。

## 書き換えパターン（適用済み）

- `proc.nodeChildProcess.on("exit", cb)`
- `if (!proc.nodeChildProcess.killed) proc.kill("SIGTERM")`
- 実行制御（kill/wait）自体は `Subprocess` のメソッド（`proc.kill()`）で従来どおり。

## 付随

- ink 8 の `useStdout().stdout` は `NodeJS.WritableStream`（`columns`/`rows` 無し）と型付けされる。端末サイズ取得には `as unknown as { stdout: NodeJS.WriteStream }` のダブルキャストが必要（単独 cast は TS2352）。
