---
name: extensions-cliテスト修正
copyright: © 2026 Schwarzemona All rights reserved.
---

# extensions-cliテスト修正

## テーマの目的

`extensions/cli` の Vitest テスト(25件失敗 / 10ファイル)をWindows環境ですべて成功させる。

## テーマのコンテキスト

- フォークでsalvageされたCLI(`58fb55b9b`)にi18n・telemetry削除などの変更が入った後、`npm test` で25件失敗。
- 失敗の内訳(2026時点):
  - ANSIカラー混入による文字列一致失敗: asciiArt(2), slashCommands.info(3), MarkdownRenderer.thinking(1), ColoredDiff(1)
  - モック未呼び出し: MCPService(6)
  - タイムアウト: serve --org(1), CtrlCProcessHandling import(1)
  - Ink TUI挙動: TUIChat.editMessage(6), TUIChat.compactionCancellation(1), TUIChat.toolDisplay(1)

## テーマの作業計画

1. 失敗テストを種別ごとに再現・原因特定する
2. カラー/TTY依存はテスト環境の決定論化(chalkレベル固定等)で対応
3. MCPServiceのモックパス問題を修正
4. タイムアウト2件を調査
5. TUI関連テストを調査・修正
6. 全体再実行で確認

## テーマでの問題

1. **ANSIカラー混入(7件)**: chalk v6 / ink が実行ターミナルのTTY検出で色を付けるため、平文文字列の `toContain` 一致がWindows端末でのみ失敗していた(CIの非TTY Linuxでは成功)。
2. **Vitest v5 のコンストラクタモック制限(6件)**: `vi.fn()` を引数なしで `new` すると「did not use function or class」で例外。MCPService.test のトランスポート/Client/https.Agent モックが裸の `vi.fn()` だったため接続が `error` 扱いになっていた(上流は旧Vitestで実行していた)。
3. **ink v8 のESC遅延パーシング(7件)**: ink v8 は末尾ESCバイトを約20ms pending保持する。`stdin.write("\u001b")` を連続2回書くと1つのescapeキーイベントに融合され、double-Esc(500ms窓)検出が機能しなくなった。同期的なwrite直後のアサーションも0回扱いになった(上流はink v4系で記述)。
4. **タイムアウト(2件)**: serve --org / CtrlCProcessHandling は単独実行で5〜6秒。全体実行の並列負荷で30秒超過。
5. **toolDisplay(1件)**: 固定200ms待ちが全体実行時の負荷で不足するflaky(単独では成功)。

## 問題に対し試行したこと

- 全体実行→単独実行の切り分けで種別ごとの原因を特定(stderrログ・一時cn.log検査を含む)。
- `vitest.config.ts` の `test.env` に `FORCE_COLOR: "0"` を追加し、カラー出力を決定論化(chalk/ink両方に効く)。
- `MCPService.test.ts`: Client/Stdio/SSE/StreamableHTTP/https.Agent のモックを `vi.fn(function(this){...})` 形式(構築可能な関数)へ修正。「should get overall status」はbackground接続完了を `vi.waitFor` で待つよう変更。
- `TUIChat.editMessage.test.tsx`: 連続Esc入力を `doubleEsc()` ヘルパー(30ms間隔、500ms窓内)へ置換。
- `TUIChat.compactionCancellation.test.tsx`: ESC入力後に50ms待ってからアサーション(1件目はsetTimeout中でアサートされない空虚テストだったためasync化して実検証に変更)。
- `TUIChat.toolDisplay.test.tsx`: 固定sleepを `waitForCondition` ポーリングへ変更。
- `serve.test.ts` / `CtrlCProcessHandling.test.ts`: 該当テストへ個別タイムアウト120秒付与(単独実績5〜6秒に対する余裕)。
- 結果: **Test Files 155 passed | 5 skipped (160) / Tests 1672 passed | 49 skipped (1721)** — 失敗0件(約173秒)。

## このテーマで分かった情報

- Vitest ≥3 では `new` されるモックは実装に関数/クラスが必要(裸 `vi.fn()` は例外)。arrow関数実装も同様。
- ink v8 (`extensions/cli` は ink ^8 / React 19 / Vitest 5 へ更新済み)は末尾ESCを20ms pending保持するため、テストでのEsc入力は間隔を空けるか待機が必要。
- chalk v6 はベンダー内蔵supports-color経由で `FORCE_COLOR=0` を尊重する。Vitestの `test.env` はテストモジュールimport前に適用される。
- MCP系テストの失敗デバッグには一時CONTINUE_GLOBAL_DIR下の `logs/cn.log` が有効。
- 重いdynamic importを含むテストは単独実行時間と全体実行時の差が大きい(並列fork負荷)。

## このテーマで新しく決めたこと

- CLIテストのカラー決定には `vitest.config.ts` の `env.FORCE_COLOR="0"` を使う(テストコード内で色を無効化する個別ハックは入れない)。
- TUIテストで複数回の特殊キー入力は、ヘルパー経由で間隔を空ける書き方を推奨する。
