# ink 8 は末尾 ESC バイトを約 20ms pending 保持する

2026-11-28 時点、`extensions/cli` の ink 8（`node_modules/ink/build/input-parser.js` / `components/App.js`）実測（テーマアーカイブ `2026-11-28-extensions-cliテスト修正.md`）。

## 事実

- ink 8 の入力パーサは、chunk の末尾が ESC（`\u001b`）で完全なシーケンスを構成しない場合、`pending` として保持し、`App.js` の `pendingInputFlushDelayMilliseconds = 20` のタイマーで flush する。
- したがって `stdin.write("\u001b"); stdin.write("\u001b");` の連続実行は pending が連結され `\u001b\u001b` として 1 個の escape キーイベント（`key.meta=true`）になる。ink 4 系前提で書かれた「double Esc」操作的TUI テストは発火しなくなる。
- 同様に `write` 直後に同期的にアサートするテストも失敗する（イベントは約 20ms 後に届く）。

## パターン（テスト側、適用済み）

- double Esc は間隔を空けて書く（500ms の検出ウィンドウには収める）:
  ```tsx
  async function doubleEsc(stdin: { write: (data: string) => void }) {
    stdin.write("\u001b");
    await new Promise((resolve) => setTimeout(resolve, 30));
    stdin.write("\u001b");
  }
  ```
- 1 回の Esc への反応を確認するには `write` 後 50ms 程度の待ちを挟んでからアサートする。
- UI 状態の待ち合わせは固定 sleep ではなく `waitForCondition` ポーリングを使うと全体スイートの並列負荷にも耐える。

## 関連

- ink 4 系（上流 Continue CLI が使用）では ESC は即イベント化されていた。フォークは ink ^8 / React 19 / Vitest 5 へ更新済み。
