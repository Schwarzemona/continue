# vitest 5 では vi.mock をモジュール top-level で宣言する

2026-11-28 時点、`extensions/cli`（vitest ^5.1.2）での実測。テーマアーカイブ `2026-11-28-CLI日本語化.md` 参照。

## 事実

- `beforeEach` 等のコールバック内で呼び出された `vi.mock` は vitest の hoist 対象にならず、スイート読み込み時に transform error（`vi.mock calls defined outside of the module's top level scope` 等）が発生し、**テストファイル自体がロードできない**。
- 該当実例（HEAD から壊れていた既存の不具合）: `src/commands/serve.test.ts`、`src/telemetry/telemetryService.sessionMetadata.test.ts`。

## 修復パターン（適用済み）

- `vi.mock(path, factory)` の呼び出しを、import 直後のモジュール top-level へ移動する。ファクトリ内で `vi.fn()` を使用するだけであれば、外側の変数に依存しないためそのまま移動可能。
- `process.exit` の差し替えや `vi.spyOn(console, "log")` など、**状態変更を伴う操作は `beforeEach` に残す**（`vi.mock` は宣言のみを top-level に出す）。

## 副次知見

- top-level mock 化後の `serve.test.ts` は約 22 秒かかる重いテストであり、full run の並列負荷下では timeout による flaky な結果となることがある。単独実行では green となるため、疑わしい場合は単独実行で切り分ける。
