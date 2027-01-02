---
name: run-terminal-command仕様の復元
copyright: © 2026 Schwarzemona All rights reserved.
---

# run-terminal-command仕様の復元

## テーマの目的

`run_terminal_command` の仕様をコミット `4ee3472879c5d0b76b1d1b0e751060f7f5bc9fe3`（feat(tools): write terminal output to log files）導入前の状態へ、revertコミット2件によって戻す。

## テーマのコンテキスト

- `4ee34728` がログファイル書き込み・ライブストリーミング廃止・ANSI除去・`getRunningLog` を導入した（17ファイル、+907/−917）。
- その後続で関連ファイルに触れたコミットは `f4866d615`（fix(terminal): pin command logs to a single file: `logFilename`廃止、`run_terminal_command.log`へ固定、毎回truncate）の1件だけ。
- 関連17ファイルへ他の手当てが無いため、この2件を上から順にrevertすれば衝突なく復元できる見込み。
- 作業ツリーに無関係な未コミット変更 `core/llm/llms/OpenAI.ts` があるため、revert前にstashする。

## テーマの作業計画

1. 未コミット変更（OpenAI.ts）を stash する。
2. `f4866d615` を revert するコミットを作る。
3. `4ee34728` を revert するコミットを作る。
4. revert後のツリーが `4ee34728^` の関連ファイルと一致するか検証する。
5. core / gui の型チェックとツール関連テストを実行する。
6. stash を戻す。

## テーマでの問題

- `core/tools/implementations/runTerminalCommand.vitest.ts` の `should handle errors when executing invalid commands` が失敗した。
- 原因は日本語Windowsロケールでシェルエラーメッセージが日本語化され、`Command failed` / `not found` / `recognized` / `/error/i` のいずれにも一致しないこと。`4ee34728^` のテストコードでも同じassertionであり、今回の復元とは無関係な環境依存 flakes と判定した。

## 問題に対し試行したこと

- `git show 4ee34728^:core/tools/implementations/runTerminalCommand.vitest.ts` で該当assertionを参照し、復元前から存在する既存testであることが確認できた。修正しない。

## このテーマで分かった情報

- revertコミット2件: `68cd5669f`（`f4866d615` のrevert）、`afe83808d`（`4ee34728` のrevert）。
- `git diff 4ee34728^ HEAD -- <関連16ファイル>` が差分ゼロ = 関連ファイルは完全に導入前へ復元済み。`core/util/processTerminalStates.vitest.ts` は `4ee34728` で追加された文件なので削除された。
- 4ee34728 から HEAD の間にこれらファイルへ触ったコミットは `f4866d615` だけだったため、revertは衝突しなかった。
- 検証結果: core/gui の `tsc:check` はエラーなし。`processTerminalStates.test.ts`（Jest）25件、`ConstructMessages`/`UnifiedTerminal`（Vitest）32件すべて成功。`runTerminalCommand.vitest.ts` は35成功・1環境依存失敗。
- 作業ツリーの無関係な変更（`core/llm/llms/OpenAI.ts`）は stash / pop で退避した。
- ライブストリーミング・`logFilename`・`getRunningLog`・`UnifiedTerminal` のUIが導入前の挙動へ戻っている。

## このテーマで新しく決めたこと

- ADR 025「端末ログ外部化を取り下げ、出力をツール結果へ直接返す」を受理済みで作成し、ADR 017・018 を置き換え済みへ更新した。
- ナレッジ `2026-11-25-端末ログ外部化とバックグラウンド化時の受け継ぎの仕組み.md` と `2026-11-26-runTerminalCommandのログファイル名は単一固定.md` は歴史記録として撤回注記を付けた。
- 既存ナレッジ `2026-11-26-シェルエラー文言はOSの表示言語に依存する.md` の対策が revert で無効化したため、現状（文言照合へ戻り日本語Windowsで失敗）を反映した。
