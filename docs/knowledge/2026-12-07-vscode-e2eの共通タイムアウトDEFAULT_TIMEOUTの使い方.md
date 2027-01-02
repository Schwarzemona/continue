# VS Code e2e の共通タイムアウト DEFAULT_TIMEOUT の使い方

テーマ「PromptFile e2e失敗修正」で確認した `extensions/vscode/e2e/constants.ts` の契約。

## 値の表（単位は ms）

`BASELINE = 15_000`（上流は `10_000`、fork が引き上げ済み）。

| 定数  | 倍率 | 実時間                                                                      |
| ----- | ---- | --------------------------------------------------------------------------- |
| XS    | 0.2  | 3s                                                                          |
| SM    | 0.5  | 7.5s                                                                        |
| MD    | 1    | 15s                                                                         |
| XL    | 5    | 75s                                                                         |
| XXL   | 7    | 105s                                                                        |
| XXLP  | 8    | 120s                                                                        |
| XXXL  | 16   | 240s（コメント上は「CI でコールドスタートの Continue 拡張を待つテスト」用） |
| XXXXL | 20   | 300s（autocomplete の再トリガーループ外周）                                 |

## 勘所

- **単位は ms**。mocha の `.timeout()` / `this.timeout()` へそのまま渡す。`DEFAULT_TIMEOUT.XL * 1000` 形式は秒単位時代の残骸で、75,000,000ms ≒ 20 時間超級になり**タイムアウトが事実上効かない**。2026-12-07 に GUI(2箇所)・KeyboardShortcuts(1箇所)・`MD * 100` を正規化済み。新規記述では掛け算をしない。
- 値の選定基準:
  - `before` / `before all` が **Continue の activate 完了を待つ**場合（例 `GlobalActions.disableNextEdit()` はステータスバーの "Continue" 文字列を待つ）は `MD`(15s) では足りない。コールド起動の実 activate は ~17s。同一用途の KeyboardShortcuts は `XL` を使っており、`XL` 以上が標準。
  - `beforeEach` / `afterEach` のワークスペース操作・片付けは `XL`。
  - 長時間の送信列・スクロール検証など「遅く終わる前提の 1 テスト」は `XXLP`。
- 同じテスト内でも hook ごとに timeout を上書きしている（`this.timeout(...)`）。テスト本文は `it(...).timeout(...)` で個別指定。

## 参照

- コミット: `a0798e35e`（PromptFile の `before` を XL 化、`* 1000` / `* 100` 残骸の正規化、単位コメント追記）
