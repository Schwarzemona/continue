# ADR 024: CLI テストのカラー出力は vitest env の FORCE_COLOR=0 で決定論化する

## 状態

受理済み（2026-11-28）。

## 背景

`extensions/cli` のテストのうち asciiArt・slashCommands.info・MarkdownRenderer.thinking・ColoredDiff の 7 件は、出力文字列の `toContain` を平文で比較している。chalk 6 / ink 8 は実行環境の TTY 検出で色付けするかどうか決めるため、色付きターミナル（開発者の Windows 端末）でのみ ANSI エスケープが混入して失敗し、CI（非 TTY の Linux）では成功するという環境依存の不定性があった。テストコード側で個別に色を無効化するハックは、依存ライブラリごとに方法が違い維持コストが高い。

## 決定

- `extensions/cli/vitest.config.ts` の `test.env` に `FORCE_COLOR: "0"` を設定し、テストプロセス全体のカラーサポートレベルを 0 に固定する。
- chalk 6 のベンダー内蔵 supports-color は `FORCE_COLOR=0`（`'false'` も）を level 0 として尊重することを確認済み。ink 側の ANSI 出力も同様に無効化される。
- テストコード内にカラー無効化の個別コードは入れない。色自体を検証したいテスト（`TextBuffer.test.ts` の `\u001b` マッチ等）は明示的に ANSI を文字列として扱っており影響しないことを再実行で確認済み。

## 影響

- プラス: 開発環境・CI で同一の決定論的出力。上流 CI と同じ条件で全テストが走るため回归検出性が上がる。設定 1 箇所で全カラー依存テストに効く。
- マイナス: カラー装飾そのものを検証したい場合に、当該テストだけ env を上書きする仕組みを追加する必要が出る（現状なし）。
- 関連: テーマアーカイブ `2026-11-28-extensions-cliテスト修正.md`、ナレッジ `2026-11-28-CLIのi18n機構とテスト環境での言語固定.md`（言語の決定論化は ADR 023）。
